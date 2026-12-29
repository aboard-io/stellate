// @ts-check
// A THEME AS IT IS WRITTEN: what may be in it, what is wrong with it and what to write in its place, and all of it for one
// mode, with what it leaves out taken from the theme it is from or made from its own colors. No page in it. MIT
import { FaultError as AtlasError, fault } from '../../../command-graph/faults.js';
import { list, named } from '../../../command-graph/json.js';
import { isColor, mix } from './color.js';

/** @typedef {import('../../../../../types/theme.js').Theme} Theme */
/** @typedef {import('../../../../../types/theme.js').Mode} Mode */
/** @typedef {import('../../../../../types/theme.js').Rule} Rule */
/** @typedef {import('../../../../../types/fault.js').Fault} Fault */
/** @typedef {import('../../../../../types/theme.js').Colors} Colors */
/** @typedef {import('../../../../../types/theme.js').FillName} FillName */
/** @typedef {import('../../../../../types/theme.js').CodeName} CodeName */
/** @typedef {import('../../../../../types/theme.js').OwnColor} OwnColor */
/** @typedef {import('../../../../../types/theme.js').Type} Type */
/** the colors that have one name each @typedef {FillName | 'ink' | 'soft' | 'edge' | 'focus' | 'line'} Plain */
/** All the colors of a theme. on: of the words on a fill those that it says. own: three are always there, from paper
 * @typedef {Record<Plain, string> & { on: Partial<Record<FillName | 'kind', string>>, code: Record<CodeName, string>, given: 'keep' | 'series',
 *   series: readonly string[], kinds: Record<string, string>, own: Record<string, OwnColor> & Record<'nothing' | 'lens-low' | 'lens-high', OwnColor> }} AllColors */
/** How words are set, with nothing left out
 * @typedef {Required<Omit<Type, 'weight' | 'case' | 'tracking'>> & { weight: Required<NonNullable<Type['weight']>>,
 *   case: Required<NonNullable<Type['case']>>, tracking: Required<NonNullable<Type['tracking']>> }} AllType */
/** A theme with nothing left out, in one mode @typedef {{ name: string, mode: Mode, color: AllColors, type: AllType,
 *   space: Required<NonNullable<Theme['space']>>, shape: Required<NonNullable<Theme['shape']>>, open: Required<NonNullable<Theme['open']>>,
 *   motion: Required<NonNullable<Theme['motion']>>, rules: readonly Rule[], repair: 'auto' | 'reject' }} Whole */
/** what a theme says for one mode @typedef {Partial<Omit<Theme, 'name' | 'from' | 'modes' | 'repair'>>} Said */
/** What somebody wrote as a T: each name of it may be missing, or hold anything
 * @template T @typedef {{ readonly [K in T extends T ? keyof T : never]?: unknown }} Rough */

/** @type {readonly FillName[]} */ const FILLS = ['ground', 'surface', 'well', 'track', 'accent', 'good', 'warn', 'bad', 'live', 'mark'];
const INKS = /** @type {const} */ (['ink', 'soft']), LINES = /** @type {const} */ (['edge', 'focus', 'line']);
/** @type {readonly CodeName[]} */ const CODE = ['name', 'keyword', 'string', 'number', 'comment', 'method', 'plain'];
/** what is in each part of a theme */
const KEYS = {
  theme: ['name', 'from', 'color', 'type', 'space', 'shape', 'open', 'motion', 'rules', 'modes', 'repair'],
  color: [...FILLS, ...INKS, ...LINES, 'on', 'code', 'series', 'given', 'kinds', 'own'],
  type: ['text', 'code', 'steps', 'line', 'weight', 'case', 'tracking', 'cut'],
  space: ['pad', 'target'], shape: ['corner', 'edge', 'lift'], open: ['at'], motion: ['fly', 'open'],
  rule: ['kind', 'depth', 'state', 'where', 'set'],
  weight: ['heading', 'opens', 'leaf', 'note'], on: [...FILLS, 'kind'], code: CODE,
};
const MOVES = /** @type {const} */ (['opensAt', 'layout', 'sign']);
const PAINTS = ['fill', 'tint', 'over', 'ink', 'edge', 'edgeTint', 'edgeWidth', 'corner', 'rule', 'ruleWidth'];
/** @type {readonly import('../../../../../types/theme.js').RuleState[]} */ const STATES = ['chosen', 'pointed', 'open', 'lit', 'pale', 'live', 'changed', 'loading', 'failed'];
const MODES = ['light', 'dark', 'contrast'];

/** the themes that another can be from, by name @type {Map<string, Theme>} */ const known = new Map();
/** these are always there: compile.js brings them */ const BUILT = ['paper', 'white', 'black'];

/** the one of a list that was probably meant @param {string} word @param {Iterable<string, unknown, unknown>} list */
function nearest(word, list) {
  const far = (/** @type {string} */ a, /** @type {string} */ b) => {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; ++i) {
      let left = i;
      const next = row.map((up, j) => left = j ? Math.min(left + 1, up + 1, /** @type {number} */ (row[j - 1]) + (a[i - 1] === b[j - 1] ? 0 : 1)) : i);
      row = next;
    }
    return /** @type {number} */ (row.at(-1));
  };
  const best = [...list].map(q => ({ q, n: far(word.toLowerCase(), q.toLowerCase()) })).sort((a, b) => a.n - b.n)[0];
  return best && best.n <= Math.max(2, word.length / 3) ? best.q : '';
}

// ---- what is wrong with it
/** Every mistake in the shape of a theme @param {unknown} given @returns {Fault[]} */
function faultsOf(given) {
  /** @type {Fault[]} */ const out = [];
  const theme = named(given) ? /** @type {Rough<Theme>} */ (given) : null, own = theme && inner(theme.color).own;
  const name = typeof theme?.name === 'string' && theme.name || 'a theme';
  const bad = (/** @type {string} */ code, /** @type {string} */ at, /** @type {unknown} */ found, /** @type {string} */ wanted,
    /** @type {string} */ repair) => void out.push(fault(code, `${name} ${at}`.trim(), told(found), wanted, repair));
  if (!theme) {
    bad('theme.shape', '', given, 'an object with a name', "{ name: 'mine', from: 'paper', color: { accent: '#1846c7' } }");
    return out;
  }
  if (typeof theme.name !== 'string' || !theme.name) bad('theme.name', 'name', theme.name, 'a name', "name: 'mine'");
  if (theme.from != null && !among([...BUILT, ...known.keys()], theme.from))
    bad('theme.from', 'from', theme.from, 'a theme that was made before this one',
    `from: '${nearest(String(theme.from), [...BUILT, ...known.keys()]) || 'paper'}'`);
  if (theme.repair != null && !among(['auto', 'reject'], theme.repair))
    bad('theme.repair', 'repair', theme.repair, "'auto' or 'reject'", "repair: 'auto'");
  inside(theme, '', KEYS.theme);
  for (const [m, part] of entries(theme.modes)) {
    if (!MODES.includes(m)) bad('theme.key', `modes.${m}`, m, 'light, dark or contrast', nearest(m, MODES) || 'dark');
    else inside(part, `modes.${m}.`, KEYS.theme.filter(k => !['name', 'from', 'modes', 'repair'].includes(k)));
  }
  return out;

  /** @param {unknown} o @param {string} at @param {readonly string[]} list */
  function keys(o, at, list) {
    for (const [k, v] of entries(o)) {
      if (list.includes(k)) { if (typeof v === 'function') bad('theme.data', at + k, v, 'data', 'write its value'); continue; }
      const near = nearest(k, list);
      bad('theme.key', at + k, k, 'one of ' + list.join(', '),
        near || (at.endsWith('color.') && isColor(v) ? `own: { '${k}': { value: '${v}', role: 'fill' } }` : 'leave it out'));
    }
  }
  /** @param {unknown} v @param {string} at */
  function color(v, at) {
    if (isColor(v)) return;
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(v));
    bad('theme.color', at, v, "a color as '#rrggbb'",
      short ? `'#${short.slice(1).map(c => c + c).join('')}'` : "six digits after a #, such as '#1846c7'");
  }
  /** @param {unknown} v @param {string} at @param {number} low @param {number} high */
  function number(v, at, low, high) {
    if (v == null || typeof v === 'number' && v >= low && v <= high) return;
    const n = Number(v), near = Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : low;
    bad('theme.number', at, v, `a number from ${low} to ${high}`, String(near));
  }
  /** @param {unknown} said @param {string} at @param {readonly string[]} list */
  function inside(said, at, list) {
    keys(said, at, list);
    const t = /** @type {Rough<Said>} */ (said ?? {});
    for (const part of PARTS)
      if (t[part] != null) keys(t[part], `${at}${part}.`, KEYS[part]);
    const c = inner(t.color);
    for (const k of [...FILLS, ...INKS, ...LINES]) if (c[k] != null) color(c[k], `${at}color.${k}`);
    for (const k of /** @type {const} */ (['on', 'code'])) {
      keys(c[k], `${at}color.${k}.`, KEYS[k]);
      for (const [n, v] of entries(c[k])) color(v, `${at}color.${k}.${n}`);
    }
    if (c.given != null && !among(['keep', 'series'], c.given))
      bad('theme.given', `${at}color.given`, c.given, "'keep' or 'series'", "given: 'series'");
    const series = items(c.series);
    if (c.series && !series.length) bad('theme.series', `${at}color.series`, 'nothing', 'one color at least', "['#7fa6d6']");
    series.forEach((v, i) => color(v, `${at}color.series[${i}]`));
    for (const [n, v] of entries(c.kinds)) color(v, `${at}color.kinds.${n}`);
    for (const [n, v] of entries(c.own)) {
      if (!v || typeof v !== 'object') bad('theme.own', `${at}color.own.${n}`, v, 'its value and its role',
        `{ value: '${isColor(v) ? v : '#1846c7'}', role: 'fill' }`);
      else {
        const { value, role } = /** @type {Rough<OwnColor>} */ (v);
        color(value, `${at}color.own.${n}.value`);
        if (!among(['word', 'edge', 'fill'], role)) bad('theme.role', `${at}color.own.${n}.role`,
          role, "'word', 'edge' or 'fill'", "role: 'fill'");
      }
    }
    const y = /** @type {Rough<Type>} */ (t.type || {}), { pad, target } = /** @type {Rough<Whole['space']>} */ (t.space || {});
    const { corner, edge, lift } = /** @type {Rough<Whole['shape']>} */ (t.shape || {}), motion = /** @type {Rough<Whole['motion']>} */ (t.motion || {});
    keys(y.weight, `${at}type.weight.`, KEYS.weight);
    for (const [n, v] of entries(y.weight)) number(v, `${at}type.weight.${n}`, 100, 900);
    if (y.steps && items(y.steps).length !== 6)
      bad('theme.steps', `${at}type.steps`, items(y.steps).length + ' sizes', '6 sizes', '[11, 12, 14, 17, 21, 26]');
    items(y.steps).forEach((v, i) => number(v, `${at}type.steps[${i}]`, 11, 72));
    number(y.line, `${at}type.line`, 1, 2);
    if (y.cut != null && typeof y.cut !== 'boolean') bad('theme.cut', `${at}type.cut`, y.cut, 'true or false', 'cut: false');
    number(pad, `${at}space.pad`, 0, 40);
    number(target, `${at}space.target`, 24, 96);
    number(corner, `${at}shape.corner`, 0, 40);
    number(edge, `${at}shape.edge`, 0, 8);
    number(lift, `${at}shape.lift`, 0, 1);
    number(/** @type {Rough<Whole['open']>} */ (t.open || {}).at, `${at}open.at`, 80, 1200);
    for (const k of /** @type {const} */ (['fly', 'open'])) number(motion[k], `${at}motion.${k}`, 0, 4);
    const names = new Set(paintNames({ .../** @type {{}} */ (own), .../** @type {{}} */ (c.own) }));
    items(t.rules).forEach((r, i) => rule(r, `${at}rules[${i}]`, names));
  }
  /** @param {unknown} said @param {string} at @param {Set<string>} names */
  function rule(said, at, names) {
    keys(said, at + '.', KEYS.rule);
    const r = /** @type {Rough<Rule>} */ (said ?? {}), set = /** @type {Rough<Rule['set']>} */ (r.set);
    if (!set) return bad('theme.rule', at, said, 'what it sets', "{ kind: 'folder', set: { fill: 'surface' } }");
    keys(set, at + '.set.', [...PAINTS, ...MOVES]);
    if (r.state != null && !among(STATES, r.state)) bad('theme.state', at + '.state', r.state, 'one of ' + STATES.join(', '),
      `state: '${nearest(String(r.state), STATES) || 'chosen'}'`);
    if (r.state != null || r.where != null) for (const k of MOVES) if (set[k] != null) bad('theme.moves', `${at}.set.${k}`, k,
      'only paints by state: a press must not move the map', `leave ${k} out, or say it in a rule with a kind or a depth alone`);
    for (const k of /** @type {const} */ (['fill', 'over', 'ink', 'edge'])) if (set[k] != null && !among([...names], set[k]))
      bad('theme.paint', `${at}.set.${k}`, set[k], 'the name of a color, not a color', isColor(set[k])
        ? `add it to color.own with its role, and write its name` : `'${nearest(String(set[k]), names) || 'surface'}'`);
    for (const k of /** @type {const} */ (['tint', 'edgeTint'])) number(set[k], `${at}.set.${k}`, 0, 1);
    for (const k of /** @type {const} */ (['edgeWidth', 'ruleWidth'])) number(set[k], `${at}.set.${k}`, 0, 8);
    number(set.corner, `${at}.set.corner`, 0, 40);
    number(set.opensAt, `${at}.set.opensAt`, 80, 1200);
    const d = r.depth;
    if (d != null && !(list(d) ? d.length === 2 && typeof d[0] === 'number' && typeof d[1] === 'number' && d[0] <= d[1] : typeof d === 'number' && Number.isInteger(d) && d >= 0))
      bad('theme.depth', at + '.depth', d, 'a depth, or from and to', 'depth: [1, 3]');
    const w = r.where;
    if (w != null && !(named(w) && typeof /** @type {Rough<{ field: string }>} */ (w).field === 'string' && ('is' in w || 'over' in w || 'under' in w)))
      bad('theme.where', at + '.where', w, 'a field, and what it is, or what it is over or under', "{ field: 'size', over: 100 }");
  }
}
const told = (/** @type {unknown} */ v) => v === undefined ? 'nothing' : typeof v === 'function' ? 'a function'
  : typeof v === 'string' ? `"${v}"` : JSON.stringify(v);
/** the parts of a theme that have names of their own in them */ const PARTS = /** @type {const} */ (['color', 'type', 'space', 'shape', 'open', 'motion']);
/** what is in something, by its names, whatever it is @param {unknown} o @returns {[string, unknown][]} */
const entries = o => Object.entries(/** @type {Readonly<Record<string, unknown>>} */ (o || {}));
/** a list, or none @param {unknown} v */ const items = v => list(v) ? v : [];
/** the colors, as they were written @param {unknown} c */ const inner = c => /** @type {Rough<Colors>} */ (c || {});
/** @param {readonly unknown[]} l @param {unknown} v */ const among = (l, v) => l.includes(v);
/** every name that a rule may use @param {object} [own] */
const paintNames = own => [...FILLS, ...INKS, ...LINES, 'kind', 'on-kind', ...FILLS.map(f => 'on-' + f),
  ...CODE.map(c => 'code-' + c), ...Object.keys(own || {})];

/** Checks a theme, freezes it and gives it back. Another can then be from it by its name
 * @param {Theme} theme @returns {Theme} */
function defineTheme(theme) {
  const faults = faultsOf(theme);
  if (faults.length) throw new AtlasError(faults);
  freeze(theme);
  known.set(theme.name, theme);
  return theme;
}
/** @param {unknown} o */
function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) for (const [, v] of entries(Object.freeze(o))) freeze(v);
}

// ---- all of it, for one mode
/** Checks rules that are in no theme, such as those of a plug-in or a page
 * @param {string} name whose they are @param {readonly Rule[]} rules @param {Record<string, OwnColor>} [own] the colors that they may name */
const rulesOf = (name, rules, own) => faultsOf({ name, rules, color: { own } });
/** One level of objects in each other, and the later wins @template {object} T @param {T} a @param {object | undefined} b @returns {T} */
function over(a, b) {
  const was = /** @type {Readonly<Record<string, unknown>>} */ (a), out = { ...was };
  for (const [k, v] of entries(b))
    out[k] = named(v) && k !== 'on' ? { .../** @type {{} | undefined} */ (was[k]), ...v } : v;
  return /** @type {T} */ (out);
}
/** What follows from the first colors of a theme, when it does not say it itself @param {AllColors} c all of them so far
 * @param {Colors | undefined} said what this theme says */
function follows(c, said) {
  if (!said || !(said.ground || said.surface || said.ink)) return c;
  const { ground, surface, ink } = c, put = (/** @type {Plain} */ k, /** @type {string} */ v) => { if (!said[k]) c[k] = v; };
  put('well', mix(ground, ink, 0.08));
  put('track', mix(ground, ink, 0.16));
  put('line', mix(ground, ink, 0.2));
  put('soft', mix(ink, ground, 0.28));
  put('edge', mix(ink, ground, 0.45));
  put('mark', mix(surface, c.live, 0.2));
  if (said.accent) put('focus', c.accent);
  if (!said.on?.kind) c.on = { ...c.on, kind: surface };
  return c;
}
/** @param {Theme} theme @param {Mode} mode @param {boolean} [strong] with the rules for more contrast in it, whatever the
 * mode is @returns {Whole} */
function whole(theme, mode, strong) {
  // (one with a ground of its own and nothing for the dark is the same in the dark)
  if (mode === 'dark' && theme.color?.ground && !theme.modes?.dark && !theme.modes?.light
    && theme.name !== 'paper') return { ...whole(theme, 'light', strong), mode };
  const up = theme.name === 'paper' ? null : known.get(theme.from || 'paper');
  // (paper is from none, for it says all of it)
  let w = up ? whole(up, mode, strong) : /** @type {Whole} */ (/** @type {Rough<Whole>} */ ({ color: {}, type: {}, space: {}, shape: {}, open: {}, motion: {}, rules: [] }));
  const edges = strong && mode !== 'contrast' && theme.modes?.contrast?.rules;
  /** @type {(Said | undefined)[]} */ const parts = [theme, theme.modes?.[mode], edges ? { rules: edges } : undefined];
  for (const part of parts) {
    if (!part) continue;
    const next = { ...w, rules: [...w.rules, ...(part.rules || [])], color: over(w.color, part.color), type: over(w.type, part.type),
      space: over(w.space, part.space), shape: over(w.shape, part.shape), open: over(w.open, part.open), motion: over(w.motion, part.motion) };
    // (the words on a fill belong to that fill: those of the theme it is from are found again)
    const c = part.color;
    next.color.on = { ...(c?.ground || c?.surface ? {} : w.color.on), ...c?.on };
    if (up) next.color = follows(next.color, c);
    // (the parts of a file go by the colors of code, unless it says them)
    if (up && c?.code && !c.kinds) next.color.kinds = {};
    w = next;
  }
  return { ...w, name: theme.name, mode, repair: theme.repair || 'auto' };
}
/** the theme of a name @param {string} name */
const themeOf = name => known.get(name);
const themeNames = () => [...known.keys()];

export { CODE, FILLS, INKS, LINES, PAINTS, STATES, defineTheme, faultsOf, nearest, rulesOf, themeNames, themeOf, whole };
