// How things look. A theme is data. Decisions 3, 4, 19 and 22 of docs/LIBRARY.md.

export type Mode = 'light' | 'dark' | 'contrast';
/** What words, or a line, or a fill is on */
export type FillName = 'ground' | 'surface' | 'well' | 'track' | 'accent' | 'good' | 'warn' | 'bad' | 'live' | 'mark';
/** The sorts of words in code. The parts of a file (a function, a class) have the same colors */
export type CodeName = 'name' | 'keyword' | 'string' | 'number' | 'comment' | 'method' | 'plain';
export type PaintName = FillName | 'ink' | 'soft' | 'edge' | 'focus' | 'line' | 'kind' | `on-${FillName | 'kind'}`
  | `code-${CodeName}` | (string & {});
/** The name of a color, never the color itself. A plug-in's own is `waiting` in it, and `acme/review:waiting` outside */
export type Paint = PaintName;

/** What a color is for. It says what it is measured against: words 7 to 1, an edge 3 to 1, and a custom fill is decorative */
export type Role = 'word' | 'edge' | 'fill';
export interface OwnColor { value: string; role: Role }
/** Colors are '#rrggbb' */
export interface Colors {
  ground?: string; surface?: string; well?: string; track?: string;
  ink?: string; soft?: string; edge?: string; focus?: string;
  accent?: string; good?: string; warn?: string; bad?: string;
  /** a thin line between two rows. It parts, and says nothing, so nothing is asked of it */
  line?: string;
  /** what happens now, and what lies under words that were looked for */
  live?: string; mark?: string;
  /** the words on a fill. The library finds what is not said. `kind`: the second ink, for fills that `ink` is not read on */
  on?: Partial<Record<FillName | 'kind', string>>;
  code?: Partial<Record<CodeName, string>>;
  /** what is done with a color that comes with the data: it is kept, or gets one of `series` instead */
  given?: 'keep' | 'series';
  /** colors for kinds, given out as they are met */
  series?: readonly string[];
  kinds?: Record<string, string>;
  /** your own, by name */
  own?: Record<string, OwnColor>;
}

/** The six steps of `type.steps`, from the least */
export type TextSize = 'note' | 'text' | 'name' | 'title' | 'figure' | 'display';
export type Weight = 'heading' | 'opens' | 'leaf' | 'note';
export interface Type {
  text?: string;
  code?: string;
  /** px, for note, text, name, title, figure and display */
  steps?: readonly [number, number, number, number, number, number];
  line?: number;
  weight?: Partial<Record<Weight, number>>;
  case?: { heading?: 'upper' | 'none' };
  tracking?: { heading?: number };
  /** false: a name on the map is never cut. It is there whole, on one line or more, or its sign stands for it */
  cut?: boolean;
}

export interface Theme {
  name: string;
  /** the theme that it changes. `paper` when nothing is said */
  from?: string;
  color?: Colors;
  type?: Type;
  /** pad: round words in a list or a window. target: the least that a finger is given */
  space?: { pad?: number; target?: number };
  /** lift: how dark the shadow of a window is, 0 to 1 */
  shape?: { corner?: number; edge?: number; lift?: number };
  /** at how many px wide a thing shows what is in it */
  open?: { at?: number };
  /** 1 is the usual time, and 0 none */
  motion?: { fly?: number; open?: number };
  /** the last that fits wins */
  rules?: readonly Rule[];
  modes?: Partial<Record<Mode, Omit<Theme, 'name' | 'from' | 'modes' | 'repair'>>>;
  /** what is done with a color that cannot be read: `auto` moves its lightness and tells, `reject` refuses the theme */
  repair?: 'auto' | 'reject';
}

export type RuleState = 'chosen' | 'pointed' | 'open' | 'lit' | 'pale' | 'live' | 'changed' | 'loading' | 'failed';
/** What stands for many kinds: a thing with others in it, a file, what a file is made of, a thing with nothing in it, and
 * the box of all that is too small. Any other word is the name of a kind */
export type Sort = 'folder' | 'file' | 'part' | 'leaf' | 'bundle';
/** `field` is a name in the thing: 'size', 'data.load' */
export type Where = { field: string } & ({ is: string | number | boolean | null } | { over: number } | { under: number }
  | { over: number; under: number });
/** What a rule may set by state */
export interface Paints {
  fill?: Paint;
  /** how much of the fill, 0 to 1, over what is under it. 1 where a rule says a fill and not this */
  tint?: number;
  /** what is under it. `ground` when nothing is said */
  over?: Paint;
  ink?: Paint;
  edge?: Paint;
  /** how much of the edge's color, 0 to 1, over the thing's own ground. 1 where a rule says an edge and not this */
  edgeTint?: number;
  edgeWidth?: number;
  corner?: number;
  rule?: 'top' | 'none';
  ruleWidth?: number;
}
/** What moves things. Only the kind and the depth may set it, so that the map stays still under a press.
 * opensAt: as `open.at`, for these. layout: the name of the one for what is in these. sign: the name of a kind whose sign they
 * have, or null for none */
export interface Geometry { opensAt?: number; layout?: string; sign?: string | null }
export interface StillRule {
  kind?: Sort | (string & {}) | readonly string[];
  depth?: number | readonly [from: number, to: number];
  state?: undefined;
  where?: undefined;
  set: Paints & Geometry;
}
export interface LiveRule {
  kind?: Sort | (string & {}) | readonly string[];
  depth?: number | readonly [from: number, to: number];
  state?: RuleState;
  where?: Where;
  set: Paints;
}
export type Rule = StillRule | LiveRule;

/** How one thing looks, when every rule has been asked. Colors here are the ones that are really drawn */
export interface Look {
  /** '#rrggbb': its ground, the edge round it, and its words */
  readonly fill: string; readonly edge: string; readonly ink: string;
  readonly edgeWidth: number; readonly corner: number;
  readonly rule: 'top' | 'none'; readonly ruleWidth: number;
  readonly sign: string | null;
  readonly opensAt: number; readonly layout: string | null;
}
