// Declarative theme, color token, and style rule types.
export type Mode = 'light' | 'dark' | 'contrast';
/** Semantic surface/fill token names. */
export type FillName = 'ground' | 'surface' | 'well' | 'track' | 'accent' | 'good' | 'warn' | 'bad' | 'live' | 'mark';
/** Syntax highlighting token names shared across code previews and views. */
export type CodeName = 'name' | 'keyword' | 'string' | 'number' | 'comment' | 'method' | 'plain';
export type PaintName = FillName | 'ink' | 'soft' | 'edge' | 'focus' | 'line' | 'kind' | `on-${FillName | 'kind'}`
  | `code-${CodeName}` | (string & {});
/** Color token name (never a raw hex literal). Plugin tokens resolve as `pluginName:token`. */
export type Paint = PaintName;
/** Contrast validation role: `'word'` enforces 7:1, `'edge'` enforces 3:1, `'fill'` is decorative. */
export type Role = 'word' | 'edge' | 'fill';
export interface OwnColor { value: string; role: Role }

/** Color palette using `#rrggbb` hex strings. */
export interface Colors {
  ground?: string; surface?: string; well?: string; track?: string;
  ink?: string; soft?: string; edge?: string; focus?: string;
  accent?: string; good?: string; warn?: string; bad?: string;
  /** Subtle divider line between rows (exempt from contrast checks). */
  line?: string;
  /** Live-activity indicator and search-match highlight colors. */
  live?: string; mark?: string;
  /** Explicit foreground colors on each fill. Missing pairs are computed automatically. */
  on?: Partial<Record<FillName | 'kind', string>>;
  code?: Partial<Record<CodeName, string>>;
  /** Whether to honor item-supplied colors (`'keep'`) or map them onto `series`. */
  given?: 'keep' | 'series';
  /** Default categorical color palette assigned to kinds in order of appearance. */
  series?: readonly string[];
  kinds?: Record<string, string>;
  /** Custom named color tokens declared by themes or plugins. */
  own?: Record<string, OwnColor>;
}

/** Named sizes corresponding to the six entries of `type.steps`. */
export type TextSize = 'note' | 'text' | 'name' | 'title' | 'figure' | 'display';
export type Weight = 'heading' | 'opens' | 'leaf' | 'note';
export interface Type {
  text?: string;
  code?: string;
  /** Pixel sizes for `note`, `text`, `name`, `title`, `figure`, and `display`. */
  steps?: readonly [number, number, number, number, number, number];
  line?: number;
  weight?: Partial<Record<Weight, number>>;
  case?: { heading?: 'upper' | 'none' };
  tracking?: { heading?: number };
  /** When `false`, map labels never truncate—they wrap onto up to three lines or collapse to an icon. */
  cut?: boolean;
}

export interface Theme {
  name: string;
  /** Base theme to inherit from. Defaults to `'paper'`. */
  from?: string;
  color?: Colors;
  type?: Type;
  /** `pad`: inner spacing in lists/panels. `target`: minimum touch target size in px. */
  space?: { pad?: number; target?: number };
  /** `lift`: window drop-shadow strength in `[0, 1]`. */
  shape?: { corner?: number; edge?: number; lift?: number };
  /** Minimum projected width in px before a container reveals its children. */
  open?: { at?: number };
  /** Animation duration multipliers (`1` = default, `0` = instant). */
  motion?: { fly?: number; open?: number };
  /** Conditional styling rules evaluated in order (last match wins). */
  rules?: readonly Rule[];
  modes?: Partial<Record<Mode, Omit<Theme, 'name' | 'from' | 'modes' | 'repair'>>>;
  /** Contrast failure policy: `'auto'` adjusts lightness and reports a fault; `'reject'` throws. */
  repair?: 'auto' | 'reject';
}

export type RuleState = 'chosen' | 'pointed' | 'open' | 'lit' | 'pale' | 'live' | 'changed' | 'loading' | 'failed';
/** Built-in structural kind categories matched by rules (`bundle` groups items too small to label). */
export type Sort = 'folder' | 'file' | 'part' | 'leaf' | 'bundle';
/** Property predicate evaluated against an item (e.g. `'size'`, `'data.load'`). */
export type Where = { field: string } & ({ is: string | number | boolean | null } | { over: number } | { under: number }
  | { over: number; under: number });
/** Visual paint properties modifiable by state-dependent rules. */
export interface Paints {
  fill?: Paint;
  /** Blend opacity of `fill` over `over` in `[0, 1]`. Defaults to `1`. */
  tint?: number;
  /** Base token blended beneath `fill`. Defaults to `'ground'`. */
  over?: Paint;
  ink?: Paint;
  edge?: Paint;
  /** Blend opacity of `edge` over the item background in `[0, 1]`. Defaults to `1`. */
  edgeTint?: number;
  edgeWidth?: number;
  corner?: number;
  rule?: 'top' | 'none';
  ruleWidth?: number;
}
/** Layout-affecting properties restricted to static kind/depth rules so interactive state never shifts geometry. */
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

/** Final computed appearance of an item after all matching rules resolve. Colors are `#rrggbb`. */
export interface Look {
  readonly fill: string; readonly edge: string; readonly ink: string;
  readonly edgeWidth: number; readonly corner: number;
  readonly rule: 'top' | 'none'; readonly ruleWidth: number;
  readonly sign: string | null;
  readonly opensAt: number; readonly layout: string | null;
}
