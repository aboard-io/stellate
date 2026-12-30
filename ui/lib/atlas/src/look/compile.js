// @ts-check
// A THEME MADE READY: every color put right so that it can be read, and a table of how things look. What a thing looks like
// is one whole number, found by its kind, its color, its depth, its state and how open it is, and a row under that number has
// every color of it. A row is made when it is first asked for; after that a frame reads and works nothing out. No page. MIT
import { smooth } from '../../math.js';
import { FaultError as AtlasError, fault } from '../../../command-graph/faults.js';
import { isColor, lab, lum, mix, ratio, readable } from './color.js';
import { STEPS } from '../core/label.js';
import { CODE, FILLS, INKS, STATES, defineTheme, faultsOf, rulesOf, themeOf, whole } from './theme.js';
import * as grounds from '../themes/grounds.js';

// (paper, white and black are always there)
void grounds;
/** @typedef {import('./theme.js').Theme} Theme */
/** @typedef {import('./theme.js').Mode} Mode */
/** @typedef {import('./theme.js').Fault} Fault */
/** @typedef {import('./theme.js').FillName} FillName */
/** @typedef {import('./theme.js').CodeName} CodeName */
/** @typedef {import('../../../../../types/theme.js').RuleState} RuleState */
/** @typedef {import('../../../../../types/theme.js').Where} Where */
/** @typedef {import('../../../../../types/theme.js').OwnColor} OwnColor */
/** the colors of a theme, put right @typedef {import('./theme.js').AllColors & { on: Record<FillName | 'kind', string> }} Right */
/** what the rules that fit a thing set together
 * @typedef {{ [K in Exclude<keyof import('../../../../../types/theme.js').StillRule['set'], 'corner' | 'rule' | 'ruleWidth'>]?: import('../../../../../types/theme.js').StillRule['set'][K] | undefined }
 *   & { corner: number, rule: 'top' | 'none', ruleWidth: number }} Ruled */
/** A rule, and whose it is @typedef {{ from: string, at: number, rule: import('./theme.js').Rule }} Said */
/** One thing, as far as its look goes. sort: what stands for many kinds in a rule: folder, file, part or bundle. open: 0 to 1.
 * layer: how much of what is measured, or -1. heat: how much happens in it now. of: a field of the thing, for `where`
 * @typedef {{ kind: string, sort: string, color: string, depth: number, open: number, layer: number, heat: number,
 *   state?: number, of?: (field: string) => unknown }} Thing */
/** How a thing is drawn. fill: its ground now, and `now` with what happens in it. paper: its ground when it is open. rim: its
 * edge. ink, note, sign: the words on `now`, and page* on `paper`. bar: the line under a heading that is held
 * @typedef {{ no: number, base: string, fill: string, now: string, paper: string, rim: string, rimWidth: number,
 *   edge: string, edgeWidth: number, corner: number, cornerOpen: number, ink: string, note: string, sign: string,
 *   pageInk: string, pageNote: string, pageSign: string, bar: string, line: string, lineWidth: number,
 *   frame: string, frameWidth: number, file: boolean }} Row */

/** a bit for each state */
const STATE = /** @type {Readonly<Record<RuleState, number>>} */ (Object.fromEntries(STATES.map((s, i) => [s, 1 << i])));
/** what must be seen how well: words, and what is an edge or a sign */
const NEED = { light: { word: 7, edge: 3 }, dark: { word: 7, edge: 3 }, contrast: { word: 10, edge: 4.5 } };
/** which of the colors of code each part of a file has, when the theme has no color for its kind */
const PART_CODE = /** @type {Record<string, CodeName>} */ ({
  function: 'name', def: 'name', section: 'name', heading: 'name', class: 'keyword', rule: 'keyword', type: 'keyword',
  object: 'keyword', 'code-block': 'keyword', const: 'string', test: 'string', list: 'string', command: 'number',
  table: 'number', method: 'method', call: 'plain', text: 'plain', quote: 'plain', value: 'plain', record: 'plain',
  range: 'plain', block: 'plain' });
/** @typedef {{ opens: number, layout?: string | undefined, sign?: string | null | undefined }} Moves */
/** @type {Moves} */ const STILL = { opens: 1 };
/** what lies under others, and is never moved */
const PAPERS = ['ground', 'surface', 'well', 'track', 'live', 'mark'];
const WHERES = 10, SORTS = ['folder', 'file', 'part', 'bundle', 'leaf'];

/** how much later or sooner things open, and how much room is round words, by `density` */
const DENSITY = { roomy: 1.35, normal: 1, dense: 0.72 };

/** @param {Theme | string} theme @param {Mode} [mode]
 * @param {{ met?: Map<string, number>, density?: 'roomy' | 'normal' | 'dense', strong?: boolean, ramp?: readonly string[], rules?: readonly Said[],
 *   own?: Record<string, OwnColor> }} [o] met: which of `series` each color of the data has. Give the
 *   same to the next look, and kinds keep their places. rules: those of plug-ins and of the page, after the theme's.
 *   own: the colors of plug-ins, which the theme's own of the same name come before. strong: more contrast than the mode
 *   asks for. ramp: the names of the colors for what is measured, from the least */
function compile(theme, mode = 'light', o = {}) {
  const from = typeof theme === 'string' ? themeOf(theme) : theme;
  if (!from) throw Error(`there is no theme "${theme}"`);
  if (typeof theme !== 'string') {
    const wrong = faultsOf(from);
    if (wrong.length) throw new AtlasError(wrong);
  }
  const said = whole(from, mode, o.strong), need = NEED[o.strong ? 'contrast' : mode], met = o.met || /** @type {Map<string, number>} */ (new Map());
  const loose = DENSITY[o.density || 'normal'];
  /** the theme's rules, and then the others. `from` and `at` say where each is written
   * @type {Said[]} */
  const named = [...said.rules.map((rule, at) => ({ from: said.name, at, rule })), ...o.rules || []];
  const w = { ...said, rules: named.map(r => r.rule), color: { ...said.color, own: { ...o.own, ...said.color.own } },
    space: { ...said.space, pad: Math.round(said.space.pad * loose) }, open: { at: Math.round(said.open.at * loose) } };
  if (o.rules?.length) {
    const wrong = rulesOf('rules', o.rules.map(q => q.rule), w.color.own);
    if (wrong.length) throw new AtlasError(wrong);
  }
  const { colors: c, faults } = right(w, need);
  if (w.repair === 'reject' && faults.length) throw new AtlasError(faults);
  const dark = lum(c.ground) < 0.3, { rules } = w, weights = w.type.weight;

  // ---- colors as numbers
  /** @type {string[]} */ const paints = [];
  /** @type {Map<string, number>} */ const numbers = new Map();
  const no = (/** @type {string} */ color) => {
    let n = numbers.get(color);
    if (n === undefined) numbers.set(color, n = paints.push(color) - 1);
    return n;
  };
  /** the color of a kind: the theme's own, one of its series, or the one that came with the data
   * @param {string} kind @param {string} [color] */
  function colorOf(kind, color) {
    const code = PART_CODE[kind], own = c.kinds[kind] || code && c.code[code];
    if (own) return own;
    if (c.given === 'keep' && color && isColor(color)) return color;
    // (what comes grey is of no kind, and stays so)
    if (color && isColor(color) && Math.hypot(...lab(color).slice(1)) < 0.025) return c.own.nothing.value;
    const key = color || kind;
    let i = met.get(key);
    if (i === undefined) met.set(key, i = seat(key));
    return /** @type {string} */ (c.series[i % c.series.length]);
  }
  /** which of the series a color or a kind gets: the one of the nearest hue that no other has. So blue things stay blue in every
   * theme, and it does not go by which thing was seen first @param {string} key */
  function seat(key) {
    const taken = new Set(met.values()), all = c.series.map((_, i) => i);
    const free = all.filter(i => !taken.has(i));
    if (!isColor(key)) return free[0] ?? met.size % all.length;
    const turn = (/** @type {string} */ q) => { const [, a, b] = lab(q); return Math.atan2(b, a); }, at = turn(key);
    const far = (/** @type {number} */ i) => { const by = turn(/** @type {string} */ (c.series[i])) - at; return Math.abs(Math.atan2(Math.sin(by), Math.cos(by))); };
    return (free.length ? free : all).reduce((best, i) => far(i) < far(best) ? i : best);
  }
  /** @typedef {Readonly<Record<string, string | undefined>>} Names */
  const flat = /** @type {Names} */ (/** @type {Record<import('./theme.js').Plain, string>} */ (c)), on = /** @type {Names} */ (c.on), code = /** @type {Names} */ (c.code);
  /** undefined: there is no such name @param {string} name @param {string} base the color of the kind @returns {string | undefined} */
  const paint = (name, base) => name === 'kind' ? base : name === 'on-kind' ? inkOn(base)
    : name.startsWith('on-') ? on[name.slice(3)] : name.startsWith('code-') ? code[name.slice(5)]
    : flat[name] || c.own[name]?.value;
  /** (the names in a rule have been looked at) @param {string} name @param {string} base */
  const sure = (name, base) => /** @type {string} */ (paint(name, base));

  // ---- words on a fill
  /** @type {Map<string, string>} */ const inks = new Map();
  /** the ink that is read on a color: the theme's, or the one for the other sort of ground, moved as far as it must
   * @param {string} fill @param {string} [ink] @param {number} [least] */
  function inkOn(fill, ink = '', least = need.word) {
    const key = fill + ink + least;
    const had = inks.get(key);
    if (had) return had;
    let q = ink || (ratio(c.ink, fill) >= least || ratio(c.ink, fill) >= ratio(c.on.kind, fill) ? c.ink : c.on.kind);
    q = readable(q, [fill], least) || (lum(fill) > 0.18 ? '#000000' : '#ffffff');
    inks.set(key, q);
    return q;
  }
  /** a color by its name, for words or for a shape, moved until it is seen on this ground. A fill stays as it is, and so does
   * what is meant to be on one @param {string} name @param {string} fill @param {string} base @param {boolean} word @returns {string} */
  function paintOn(name, fill, base, word) {
    if (name === 'ink') return inkOn(fill);
    if (name === 'soft') return noteOn(fill, inkOn(fill));
    if (name.startsWith('on-')) return inkOn(paintOn(name.slice(3), fill, base, false), on[name.slice(3)]);
    const color = paint(name, base);
    if (!color) return inkOn(fill);
    if (PAPERS.includes(name) || c.own[name]?.role === 'fill') return color;
    return inkOn(fill, color, word ? need.word : need.edge);
  }
  /** quieter words on the same fill */
  const noteOn = (/** @type {string} */ fill, /** @type {string} */ ink) => inkOn(fill, mix(ink, fill, 0.25));
  /** a ground that some ink can be read on: between black and white there are some that none can
   * @param {string} fill */
  const ground = fill => Math.max(ratio(fill, '#ffffff'), ratio(fill, '#000000')) >= need.word ? fill
    : readable(fill, [lum(fill) > 0.18 ? '#000000' : '#ffffff'], need.word);

  // ---- rules
  const wheres = rules.flatMap(r => r.where || []);
  if (wheres.length > WHERES) throw new AtlasError([fault('theme.wheres', w.name + ' rules', wheres.length + ' rules with where',
    'ten at most', 'give each thing a kind at its source, and write a rule for the kind')]);
  const holds = (/** @type {Where} */ q, /** @type {unknown} */ v) => 'is' in q ? v === q.is
    : typeof v === 'number' && (!('over' in q) || v > q.over) && (!('under' in q) || v < q.under);
  /** @param {string} kind @param {string} sort @param {number} depth @param {number} state @param {number} where bits */
  function ruled(kind, sort, depth, state, where) {
    /** @type {Ruled} */ const set = { corner: w.shape.corner, rule: 'none', ruleWidth: 1 };
    /** @type {number[]} */ const fit = [];
    let at = 0;
    rules.forEach((r, i) => {
      const bit = r.where ? 1 << at++ : 0;
      if (r.kind && ![r.kind].flat().some(k => SORTS.includes(k) ? k === sort : k === kind)) return;
      if (r.depth != null && (typeof r.depth === 'number' ? depth !== r.depth : depth < r.depth[0] || depth > r.depth[1])) return;
      if (r.state && !(state & STATE[r.state]) || bit && !(where & bit)) return;
      // (a fill or an edge that is said without its tint is the whole of that color)
      if (r.set.fill && r.set.tint === undefined) set.tint = 1;
      if (r.set.edge && r.set.edgeTint === undefined) set.edgeTint = 1;
      Object.assign(set, r.set);
      fit.push(i);
    });
    return { set, fit };
  }
  /** @param {Ruled} set @param {string} base @param {string} [under] */
  const filled = (set, base, under) =>
    ground(mix(under || sure(set.over || 'ground', base), sure(set.fill || 'kind', base), set.tint ?? 1));
  /** an edge between a thing and what it lies on @param {Pick<Ruled, 'edge' | 'edgeTint'>} set @param {string} base @param {string} fill */
  const edged = (set, base, fill) =>
    readable(mix(fill, sure(set.edge || 'edge', base), set.edgeTint ?? 1), [fill, c.ground], need.edge) || inkOn(fill, c.edge, need.edge);

  const moving = rules.map(r => stillOf(r)).some(q => q.opensAt || q.layout || q.sign !== undefined);
  /** @type {Map<string, Moves>} */ const moved = new Map();

  // ---- the table
  /** @type {Row[]} */ const rows = [];
  /** @typedef {{ kind: string, sort: string, base: string, closed: Ruled, open: Ruled, frame: Ruled, under: string,
   *   rows: Map<number, number> }} Cell */
  /** @type {Map<string, Cell>} */ const cells = new Map();
  /** @type {Map<string, number>} */ const words = new Map();
  const word = (/** @type {string} */ s) => {
    let n = words.get(s);
    if (n === undefined) words.set(s, n = words.size);
    return n;
  };
  /** The number of the row for a thing @param {Thing} n */
  function number(n) {
    const depth = n.depth, state = n.state || 0;
    let where = 0;
    for (let i = 0; i < wheres.length; ++i) { const q = /** @type {Where} */ (wheres[i]); if (holds(q, n.of?.(q.field))) where |= 1 << i; }
    const key = [word(n.sort), word(n.kind), word(n.color), depth, state, where].join('/');
    let cell = cells.get(key);
    if (!cell) {
      // (what is chosen has a frame round it, which is a mark of its own: its edge stays as it was)
      const rule = (/** @type {number} */ more) => {
        const of = (/** @type {number} */ s) => ruled(n.kind, n.sort, depth, s | more, where).set;
        const { edge, edgeTint, edgeWidth } = of(state & ~STATE.chosen);
        return state & STATE.chosen ? { ...of(state), edge, edgeTint, edgeWidth } : of(state);
      };
      cells.set(key, cell = { kind: n.kind, sort: n.sort, base: colorOf(n.kind, n.color), closed: rule(0),
        open: rule(STATE.open),
        frame: ruled(n.kind, n.sort, depth, state | STATE.chosen, where).set, under: '', rows: new Map() });
    }
    return rowIn(cell, n);
  }
  /** @param {Cell} cell @param {{ open: number, layer: number, heat: number }} n */
  function rowIn(cell, n) {
    const open = n.open <= 0 ? 0 : 1 + Math.round(smooth(n.open) * 64);
    const heat = n.heat > 0.01 ? Math.round(n.heat * 64) : 0, layer = n.layer >= 0 ? 1 + Math.round(n.layer * 64) : 0;
    const key = (open * 66 + layer) * 66 + heat;
    let at = cell.rows.get(key);
    if (at === undefined) {
      rows.push(rowOf(cell, open, layer, heat, rows.length));
      cell.rows.set(key, at = rows.length - 1);
    }
    return at;
  }
  const ramp = (o.ramp || ['lens-low', 'lens-high']).map(n => sure(n, c.own['lens-high'].value));
  /** the color of what is measured @param {number} v 0 to 1 */
  function measured(v) {
    const at = v * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(at));
    return mix(/** @type {string} */ (ramp[i]), /** @type {string} */ (ramp[i + 1]), at - i);
  }
  /** @param {Cell} q @param {number} open 0, or 1 to 65 on the way @param {number} layer @param {number} heat
   * @param {number} at @returns {Row} */
  function rowOf(q, open, layer, heat, at) {
    const { base, under } = q;
    // (what is measured takes the place of the kind's color, and of all of the ground of what is small)
    const own = layer ? measured((layer - 1) / 64) : base;
    const closed = filled(layer && q.sort === 'part' ? { ...q.closed, tint: 1 } : q.closed, own, under);
    const paper = filled(q.open, q.sort === 'part' ? base : own, under);
    const fill = open ? ground(mix(closed, paper, (open - 1) / 64)) : closed;
    const now = heat ? ground(mix(fill, c.live, heat / 64)) : fill, set = open ? q.open : q.closed;
    const ink = inkOn(now, q.closed.ink && sure(q.closed.ink, base)), page = inkOn(paper, q.open.ink && sure(q.open.ink, base));
    const hue = c.code[PART_CODE[q.kind] || 'plain'], round = q.closed.corner;
    const wide = q.frame.edgeWidth || 3, chosen = q.frame.edgeWidth ? q.frame : { edge: 'ink' };
    return Object.freeze({ no: at, base, fill, now, paper, rim: edged(q.open, base, paper),
      rimWidth: q.open.edgeWidth ?? w.shape.edge, edge: edged(q.closed, base, closed), edgeWidth: q.closed.edgeWidth ?? 0,
      corner: round, cornerOpen: round && q.open.corner + (q.open.corner === round ? 2 : 0),
      ink, note: noteOn(now, ink), sign: inkOn(now, hue, need.edge),
      pageInk: page, pageNote: noteOn(paper, page), pageSign: inkOn(paper, hue, need.edge), bar: mix(paper, base, 0.5),
      line: edged({ edge: set.edge, edgeTint: 1 }, base, now), lineWidth: set.rule === 'top' ? set.ruleWidth : 0,
      frame: edged({ ...chosen, edgeTint: 1 }, base, c.ground),
      frameWidth: Math.max(2, wide), file: q.sort === 'file' });
  }
  /** @type {Map<string, Cell>} */ const bundles = new Map();
  /** a box of several that are too small, on the ground of what they are in @param {Row} up @param {number} depth
   * @param {number} heat @param {boolean} chosen */
  function bundle(up, depth, heat, chosen) {
    const key = up.paper + up.base + depth + chosen;
    let q = bundles.get(key);
    if (!q) {
      const of = (/** @type {number} */ s) => ruled('bundle', 'bundle', depth, s, 0).set;
      const set = of(chosen ? STATE.chosen : 0);
      bundles.set(key, q = { kind: 'bundle', sort: 'bundle', base: up.base, closed: set, open: set, frame: of(STATE.chosen),
        under: up.paper, rows: new Map() });
    }
    return /** @type {Row} */ (rows[rowIn(q, { open: 0, layer: -1, heat })]);
  }

  /** every color by the name that a mark, a pen or a plug-in says @type {Record<string, string>} */
  const names = {};
  for (const [k, v] of Object.entries(/** @type {Readonly<Record<string, unknown>>} */ (c))) if (isColor(v)) names[k] = v;
  for (const [k, v] of Object.entries(c.on)) names['on-' + k] = v;
  for (const [k, v] of Object.entries(c.code)) names['code-' + k] = v;
  for (const [k, v] of Object.entries(c.own)) names[k] = v.value;

  return {
    names, ramp, theme: from, name: w.name, mode, dark, colors: c, type: w.type, space: w.space, shape: w.shape, open: w.open,
    motion: w.motion, rules, faults, met,
    /** what moves things. When these are the same in two looks, nothing is laid out again */
    geometry: JSON.stringify([w.type.text, w.type.code, w.type.steps, w.type.weight, w.type.case, w.type.cut, w.space, w.open,
      rules.map(r => [r.kind, r.depth, stillOf(r).opensAt, stillOf(r).layout, stillOf(r).sign])
        .filter(r => r.slice(2).some(v => v !== undefined))]),
    /** What moves things of this kind at this depth: opensAt, as a share of the usual, the layout of what is
     * in it, and the kind whose sign it has
     * @param {string} kind @param {string} sort @param {number} depth */
    moves(kind, sort, depth) {
      if (!moving) return STILL;
      const key = sort + ' ' + kind + ' ' + depth, had = moved.get(key);
      if (had) return had;
      const { set } = ruled(kind, sort, depth, 0, 0), got = { opens: set.opensAt ? set.opensAt * loose / w.open.at : 1,
        layout: set.layout, sign: set.sign };
      moved.set(key, got);
      return got;
    },
    rows, paints, no, number, row: (/** @type {Thing} */ n) => /** @type {Row} */ (rows[number(n)]), bundle, colorOf, paint, paintOn, inkOn, noteOn,
    /** all of the rules, and where each is written */ said: named,
    /** which of them fit a thing, for whoever asks why it looks as it does @param {Thing} n */
    why: n => ruled(n.kind, n.sort, n.depth, (n.state || 0) | (n.open > 0 ? STATE.open : 0),
      wheres.reduce((bits, q, i) => holds(q, n.of?.(q.field)) ? bits | 1 << i : bits, 0)).fit,
    /** one of the six weights of the library as this theme has it @param {number} weight */
    weight: weight => !weight ? 0 : weight >= 700 ? weights.heading : weight >= 600 ? weights.opens
      : weight >= 500 ? weights.leaf : weights.note,
    /** How much larger than paper its words are, in all. The map has one set of steps, and this makes them and what is
     * round them larger together */
    scale: Math.round(20 * w.type.steps.reduce((/** @type {number} */ sum, n, i) =>
      sum + n / /** @type {number} */ (STEPS[i]), 0) / 6) / 20,
    /** a name with no room for all of it is written with an ellipsis */ cuts: w.type.cut !== false,
    /** the weights and capitals of words are those that they are laid out with */
    plainType: w.type.case.heading !== 'upper' && weights.heading === 700 && weights.opens === 600
      && weights.leaf === 500 && weights.note === 400,
  };
}
/** @typedef {ReturnType<typeof compile>} Look */
/** what of a rule moves things @param {import('./theme.js').Rule} r @returns {import('../../../../../types/theme.js').Paints & import('../../../../../types/theme.js').Geometry} */
const stillOf = r => r.set;

/** The colors of a theme, each moved as little as it must, and what was moved
 * @param {import('./theme.js').Whole} w @param {{ word: number, edge: number }} need @returns {{ colors: Right, faults: Fault[] }} */
function right(w, need) {
  /** @type {Fault[]} */ const faults = [];
  const c = { ...w.color, code: { ...w.color.code }, on: { ...w.color.on }, own: { ...w.color.own } };
  // Choose one pole for surfaces that must share their ink.
  const pole = (/** @type {string} */ fill) => lum(fill) > 0.18 ? '#000000' : '#ffffff';
  /** @param {string} at @param {string} color @param {string[]} on @param {number} least @returns {string} */
  const put = (at, color, on, least) => {
    const good = readable(color, on, least);
    if (!good) throw new AtlasError([fault('theme.contrast', w.name + ' ' + at,
      color + ' on ' + on.join(', '), least + ' to 1', 'choose compatible grounds')]);
    if (good !== color) {
      const low = Math.min(...on.map(f => ratio(color, f)));
      faults.push(fault('theme.contrast', `${w.name} ${w.mode} color.${at}`, `"${color}", ${low.toFixed(2)} to 1`,
        `${least} to 1 on what is under it`, `${at.split('.').at(-1)}: '${good}'`));
    }
    return good;
  };
  const ink = pole(c.ground);
  for (const k of /** @type {const} */ (['ground', 'surface', 'well'])) c[k] = put(k, c[k], [ink], need.word);
  const grounds = [c.ground, c.surface, c.well];
  for (const k of /** @type {const} */ ([...INKS, 'accent', 'good', 'warn', 'bad'])) c[k] = put(k, c[k], grounds, need.word);
  for (const k of CODE) c.code[k] = put('code.' + k, c.code[k], grounds, need.word);
  for (const k of /** @type {const} */ (['edge', 'focus'])) c[k] = put(k, c[k], grounds, need.edge);
  c.mark = put('mark', c.mark, [c.ink, ...CODE.map(k => c.code[k])], need.word);
  for (const [k, v] of Object.entries(c.own)) {
    const { value, role } = v;
    if (role !== 'fill') c.own[k] = { value: put(`own.${k}.value`, value, grounds, need[role === 'word' ? 'word' : 'edge']), role };
  }
  for (const f of FILLS) {
    if (!readable(c.ink, [c[f]], need.word)) c[f] = put(f, c[f], [pole(c[f])], need.word);
    const best = ratio(c.ink, c[f]) >= ratio(c.surface, c[f]) ? c.ink : c.surface;
    const said = c.on[f];
    c.on[f] = said ? put('on.' + f, said, [c[f]], need.word) : readable(best, [c[f]], need.word);
  }
  // (what is read on a kind's fill when the ink is not: the other end of the theme)
  c.on.kind ??= c.surface;
  return { colors: /** @type {Right} */ (c), faults };
}

/** the look for a ground that is said as a color, for a host that knows no themes @type {Map<string, Look>} */
const plain = new Map();
/** @param {string} color */
function lookOn(color) {
  let look = plain.get(color);
  if (!look) {
    const dark = lum(color) < 0.3, name = 'paper on ' + color, mode = dark ? 'dark' : 'light';
    const own = whole(/** @type {Theme} */ (themeOf('paper')), mode).color.ground === color;
    look = own ? compile('paper', mode) : compile({ name, from: 'paper', modes: { [mode]: { color: { ground: color } } } },
      mode);
    plain.set(color, look);
  }
  return look;
}

/** a look, for whoever was given a look or the name of a ground @param {Look | string | null | undefined} ground @returns {Look} */
function lookNamed(ground) {
  if (ground && typeof ground !== 'string') return ground;
  const name = ground && themeOf(ground) ? ground : 'paper';
  let look = plain.get(name);
  if (!look) plain.set(name, look = compile(name, name === 'black' ? 'dark' : 'light'));
  return look;
}

export { NEED, PART_CODE, STATE, compile, defineTheme, lookNamed, lookOn };
