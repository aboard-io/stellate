// The console's words (ui/os/app/repl-desk.js, repl-words.js, repl-looks.js) and the line that is read as them (ui/repl-engine.js).

/** where the console is: a path over what is in front */
interface ReplPlace { kind: 'track' | 'section' | 'pattern' | 'measures'; i?: number; from?: number; to?: number }
/** what an answer was about, for a surface that shows the dials of it */
interface ReplAbout { kind: string; track?: number }
/** a line that an answer prints: its text, and the line to run where it is pressed */
type ReplLine = string | { text: string; line?: string };
interface WordsAnswer { lines: ['out' | 'err', ReplLine][]; links: [string, string][]; prefill: string | null; adjust: ReplAbout | null; clear?: boolean }
interface UiState {
  words: {
    path: ReplPlace[]; style: 'notes' | 'intervals' | 'tracker'; unit: number; gate: number; clip: Note[] | null;
    cloud: { args: string[]; seed: number } | null; typed: string[]; answer: WordsAnswer | null;
  };
}
interface ExecOpts { /** a console asked, and prints the answer itself: it is heard, and not said again */ typed?: boolean }

/** the part of the song the words work on */
interface ReplWhere {
  s: Song; ti: number; tr: Track; pi: number; pat: Pattern | null; drum: boolean; sec: number | null; activeSec: number;
  measures: { from: number; to: number } | null; barSteps: number;
}
/** one pattern's share of an edit: the notes inside, and where they are */
interface ReplPart { song: Song; ti: number; pi: number; pat: Pattern; inside: Note[]; outside: Note[]; stepLo: number; stepHi: number; workLen: number; barSteps: number; isMeasureScoped: boolean }
interface ReplEdited { ok: boolean; error?: string; count?: number; forked?: boolean | number; total?: number; notes?: Note[]; plan?: { pi: number }[]; pi?: number; same?: boolean; made?: any }
interface ReplScoped { notes?: Note[]; steps?: number; pat?: Pattern | null; error?: string }
/** the song as it is being changed by a word, and what the word answers */
interface ReplDesk {
  song(): Song; ops: Op[]; dry: boolean; write(ops: Op[]): void; answer: WordsAnswer;
  push(kind: 'out' | 'err' | string, text: unknown): void; setLinks(list: [string, string][]): void; about(adjust: ReplAbout, prefill?: string | null): void; hear(t: number, notes: Note[]): void;
  entryOf(kind: string): any; hasCtx(kind: string): boolean; atOf(kind: string): number; trackIdx(): number; secIdx(): number;
  restsHere(w: ReplWhere): string; where(): ReplWhere | null; prompt(): string; findTrack(tok: unknown): number;
  scaleOf(s: Song): any; noteLen(l: number): number; wholeSteps(ns: Note[]): Note[]; cleanNotes(ns: Note[]): Note[];
  isPatternSharedOutsideSection(s: Song, k: number, ti: number, pi: number): boolean;
  applyScopedEdit(w: ReplWhere, f: (part: ReplPart) => { notes?: Note[]; len?: number; clipLen?: boolean; error?: string }): ReplEdited;
  readScopedNotes(w: ReplWhere): ReplScoped; writeNotes(w: ReplWhere, notes: Note[]): boolean; formatScope(w: ReplWhere): string; describeCtxEntry(e: ReplPlace): string;
  parseInArgs(args: string[]): any; formatPat(w: ReplWhere): string;
  editScopedPatterns(w: ReplWhere, f: (d: Song, pi: number, lo: number, hi: number, base: number, total: number) => Op[] | { error: string }): ReplEdited;
  reshape(w: ReplWhere, f: (notes: Note[], steps: number) => any, len?: number): ReplEdited;
}
/** a word as a command: word.NAME, its work at a desk */
interface ReplWord<T> {
  word: string; cat: string; syntax: string; example: string; about?: string; outside?: string;
  does(on: T, text: string, args: string[]): void | Promise<void>;
}
interface ReplLibraryLine { id: string; name: string; about: string; line: string }
/** a word, or a command of the graph, as the console lists it */
interface ReplSpec { cmd: string; cat: string; syntax: string; desc?: string; example: string; takesArgs?: boolean; label?: string; id?: string; /** the commands it is another name of */ runs?: string[] }
interface CommandSpec { /** how a console writes it, when it is one of its words */ line?: { word: string; cat: string; syntax: string; example: string } }

/** what a page lends its console */
interface ReplHost { moved?(ran?: string): void; plain?(label: string): string }
type ReplPush = (kind: string, text: unknown) => void;
/** a line of the console as a command's arguments (ui/repl-engine.js) */
interface ReplTurn {
  id?: string; args?: Record<string, unknown>; no?: string; ls?: string; does?(push: ReplPush, links: (list: [string, string][]) => void): Promise<string | void>;
  said?(heard: string[]): string | string[]; then?: string; next?: [string, Record<string, unknown>]; links?: [string, string][]; about?: ReplAbout; prefill?: string; enters?: boolean;
}
type ReplRead = (x: { args: string[]; rest: string; line: string; t: number; k: number; tr: Track; find(tok: unknown): number; host: ReplHost }) => ReplTurn;

interface S88AppApi {
  desk(song: Song, dry?: boolean): ReplDesk;
  replNames: { KEY_NAMES: string[]; SCALE_NAMES: string[]; keyIdx(tok: unknown): number; clamp(v: number, lo: number, hi: number): number; levenshtein(a: unknown, b: unknown): number };
  replWords<T>(on: (desk: ReplDesk) => T, list: ReplWord<T>[]): void;
  replPhrase(desk: ReplDesk): any;
  replAliases(): Record<string, string>;
  replSpecs: { graph(): ReplSpec[]; own(): ReplSpec[]; argWords(a: any): string };
  oneLines(): Promise<ReplLibraryLine[]>;
  genreBook(): Promise<any>;
}
