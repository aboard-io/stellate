// @ts-check
// A THEME AS IT IS WRITTEN: what may be in it, what is wrong with it and what to write in its place, and all of it for one
// mode, with what it leaves out taken from the theme it is from or made from its own colors. No page in it. MIT
import { FaultError as AtlasError, fault } from '../../../command-graph/faults.js';
import { isColor, mix } from './color.js';

/** @typedef {import('../../../../../types/theme.js').Theme} Theme */
/** @typedef {import('../../../../../types/theme.js').Mode} Mode */
/** @typedef {import('../../../../../types/theme.js').Rule} Rule */
/** @typedef {import('../../../../../types/fault.js').Fault} Fault */
/** A theme with nothing left out, in one mode @typedef {{ name: string, mode: Mode, color: any, type: any, space: any,
 *   shape: any, open: any, motion: any, rules: Rule[], repair: 'auto' | 'reject' }} Whole */

const FILLS = ['ground', 'surface', 'well', 'track', 'accent', 'good', 'warn', 'bad', 'live', 'mark'];
const INKS = ['ink', 'soft'], LINES = ['edge', 'focus', 'line'];
const CODE = ['name', 'keyword', 'string', 'number', 'comment', 'method', 'plain'];
/** what is in each part of a theme */
const KEYS = /** @type {Record<string, string[]>} */ ({
  theme: ['name', 'from', 'color', 'type', 'space', 'shape', 'open', 'motion', 'rules', 'modes', 'repair'],
  color: [...FILLS, ...INKS, ...LINES, 'on', 'code', 'series', 'given', 'kinds', 'own'],
  type: ['text', 'code', 'steps', 'line', 'weight', 'case', 'tracking', 'cut'],
  space: ['pad', 'target'], shape: ['corner', 'edge', 'lift'], open: ['at'], motion: ['fly', 'open'],
  rule: ['kind', 'depth', 'state', 'where', 'set'],
  weight: ['heading', 'opens', 'leaf', 'note'], on: [...FILLS, 'kind'], code: CODE,
});
const MOVES = ['opensAt', 'layout', 'sign'];
const PAINTS = ['fill', 'tint', 'over', 'ink', 'edge', 'edgeTint', 'edgeWidth', 'corner', 'rule', 'ruleWidth'];
const STATES = ['chosen', 'pointed', 'open', 'lit', 'pale', 'live', 'changed', 'loading', 'failed'];
const MODES = ['light', 'dark', 'contrast'];

/** the themes that another can be from, by name @type {Map<string, Theme>} */ const known = new Map();
/** these are always there: compile.js brings them */ const BUILT = ['paper', 'white', 'black'];

/** the one of a list that was probably meant @param {string} word @param {Iterable<string>} list */
function nearest(word, list) {
  const far = (/** @type {string} */ a, /** @type {string} */ b) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; ++i) {
      const next = [i];
      for (let j = 1; j <= b.length; ++j)
        next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  };
  const best = [...list].map(q => ({ q, n: far(word.toLowerCase(), q.toLowerCase()) })).sort((a, b) => a.n - b.n)[0];
  return best && best.n <= Math.max(2, word.length / 3) ? best.q : '';
}

// ---- what is wrong with it
/** Every mistake in the shape of a theme @param {any} theme @returns {Fault[]} */
function faultsOf(theme) {
  /** @type {Fault[]} */ const out = [];
  const name = typeof theme?.name === 'string' && theme.name || 'a theme';
  const bad = (/** @type {string} */ code, /** @type {string} */ at, /** @type {any} */ found, /** @type {string} */ wanted,
    /** @type {string} */ repair) => out.push(fault(code, `${name} ${at}`.trim(), told(found), wanted, repair));
  if (!theme || typeof theme !== 'object' || Array.isArray(theme)) {
    bad('theme.shape', '', theme, 'an object with a name', "{ name: 'mine', from: 'paper', color: { accent: '#1846c7' } }");
    return out;
  }
  if (typeof theme.name !== 'string' || !theme.name) bad('theme.name', 'name', theme.name, 'a name', "name: 'mine'");
  if (theme.from != null && ![...BUILT, ...known.keys()].includes(theme.from))
    bad('theme.from', 'from', theme.from, 'a theme that was made before this one',
    `from: '${nearest(String(theme.from), [...BUILT, ...known.keys()]) || 'paper'}'`);
  if (theme.repair != null && !['auto', 'reject'].includes(theme.repair))
    bad('theme.repair', 'repair', theme.repair, "'auto' or 'reject'", "repair: 'auto'");
  inside(theme, '', KEYS.theme);
  for (const [m, part] of Object.entries(theme.modes || {})) {
    if (!MODES.includes(m)) bad('theme.key', `modes.${m}`, m, 'light, dark or contrast', nearest(m, MODES) || 'dark');
    else inside(part, `modes.${m}.`, KEYS.theme.filter(k => !['name', 'from', 'modes', 'repair'].includes(k)));
  }
  return out;

  /** @param {any} o @param {string} at @param {string[]} list */
  function keys(o, at, list) {
    for (const [k, v] of Object.entries(o || {})) {
      if (list.includes(k)) { if (typeof v === 'function') bad('theme.data', at + k, v, 'data', 'write its value'); continue; }
      const near = nearest(k, list);
      bad('theme.key', at + k, k, 'one of ' + list.join(', '),
        near || (at.endsWith('color.') && isColor(v) ? `own: { '${k}': { value: '${v}', role: 'fill' } }` : 'leave it out'));
    }
  }
  /** @param {any} v @param {string} at */
  function color(v, at) {
    if (isColor(v)) return;
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(v));
    bad('theme.color', at, v, "a color as '#rrggbb'",
      short ? `'#${short.slice(1).map(c => c + c).join('')}'` : "six digits after a #, such as '#1846c7'");
  }
  /** @param {any} v @param {string} at @param {number} low @param {number} high */
  function number(v, at, low, high) {
    if (v == null || typeof v === 'number' && v >= low && v <= high) return;
    const near = Number.isFinite(+v) ? Math.min(high, Math.max(low, +v)) : low;
    bad('theme.number', at, v, `a number from ${low} to ${high}`, String(near));
  }
  /** @param {any} t @param {string} at @param {string[]} list */
  function inside(t, at, list) {
    keys(t, at, list);
    for (const part of ['color', 'type', 'space', 'shape', 'open', 'motion'])
      if (t?.[part] != null) keys(t[part], `${at}${part}.`, KEYS[part]);
    const c = t?.color || {}, own = c.own || {};
    for (const k of [...FILLS, ...INKS, ...LINES]) if (c[k] != null) color(c[k], `${at}color.${k}`);
    for (const k of ['on', 'code']) {
      keys(c[k], `${at}color.${k}.`, KEYS[k]);
      for (const [n, v] of Object.entries(c[k] || {})) color(v, `${at}color.${k}.${n}`);
    }
    if (c.given != null && !['keep', 'series'].includes(c.given))
      bad('theme.given', `${at}color.given`, c.given, "'keep' or 'series'", "given: 'series'");
    if (c.series && !c.series.length) bad('theme.series', `${at}color.series`, 'nothing', 'one color at least', "['#7fa6d6']");
    (c.series || []).forEach((/** @type {any} */ v, /** @type {number} */ i) => color(v, `${at}color.series[${i}]`));
    for (const [n, v] of Object.entries(c.kinds || {})) color(v, `${at}color.kinds.${n}`);
    for (const [n, v] of Object.entries(own)) {
      if (!v || typeof v !== 'object') bad('theme.own', `${at}color.own.${n}`, v, 'its value and its role',
        `{ value: '${isColor(v) ? v : '#1846c7'}', role: 'fill' }`);
      else {
        color(/** @type {any} */ (v).value, `${at}color.own.${n}.value`);
        if (!['word', 'edge', 'fill'].includes(/** @type {any} */ (v).role)) bad('theme.role', `${at}color.own.${n}.role`,
          /** @type {any} */ (v).role, "'word', 'edge' or 'fill'", "role: 'fill'");
      }
    }
    const y = t?.type || {};
    keys(y.weight, `${at}type.weight.`, KEYS.weight);
    for (const [n, v] of Object.entries(y.weight || {})) number(v, `${at}type.weight.${n}`, 100, 900);
    if (y.steps?.length !== undefined && y.steps.length !== 6)
      bad('theme.steps', `${at}type.steps`, y.steps.length + ' sizes', '6 sizes', '[11, 12, 14, 17, 21, 26]');
    (y.steps || []).forEach((/** @type {any} */ v, /** @type {number} */ i) => number(v, `${at}type.steps[${i}]`, 11, 72));
    number(y.line, `${at}type.line`, 1, 2);
    if (y.cut != null && typeof y.cut !== 'boolean') bad('theme.cut', `${at}type.cut`, y.cut, 'true or false', 'cut: false');
    number(t?.space?.pad, `${at}space.pad`, 0, 40);
    number(t?.space?.target, `${at}space.target`, 24, 96);
    number(t?.shape?.corner, `${at}shape.corner`, 0, 40);
    number(t?.shape?.edge, `${at}shape.edge`, 0, 8);
    number(t?.shape?.lift, `${at}shape.lift`, 0, 1);
    number(t?.open?.at, `${at}open.at`, 80, 1200);
    for (const k of ['fly', 'open']) number(t?.motion?.[k], `${at}motion.${k}`, 0, 4);
    const names = new Set(paintNames({ ...theme.color?.own, ...own }));
    (t?.rules || []).forEach((/** @type {any} */ r, /** @type {number} */ i) => rule(r, `${at}rules[${i}]`, names));
  }
  /** @param {any} r @param {string} at @param {Set<string>} names */
  function rule(r, at, names) {
    keys(r, at + '.', KEYS.rule);
    if (!r?.set) return void bad('theme.rule', at, r, 'what it sets', "{ kind: 'folder', set: { fill: 'surface' } }");
    keys(r.set, at + '.set.', [...PAINTS, ...MOVES]);
    if (r.state != null && !STATES.includes(r.state)) bad('theme.state', at + '.state', r.state, 'one of ' + STATES.join(', '),
      `state: '${nearest(String(r.state), STATES) || 'chosen'}'`);
    if (r.state != null || r.where != null) for (const k of MOVES) if (r.set[k] != null) bad('theme.moves', `${at}.set.${k}`, k,
      'only paints by state: a press must not move the map', `leave ${k} out, or say it in a rule with a kind or a depth alone`);
    for (const k of ['fill', 'over', 'ink', 'edge']) if (r.set[k] != null && !names.has(r.set[k]))
      bad('theme.paint', `${at}.set.${k}`, r.set[k], 'the name of a color, not a color', isColor(r.set[k])
        ? `add it to color.own with its role, and write its name` : `'${nearest(String(r.set[k]), names) || 'surface'}'`);
    for (const k of ['tint', 'edgeTint']) number(r.set[k], `${at}.set.${k}`, 0, 1);
    for (const k of ['edgeWidth', 'ruleWidth']) number(r.set[k], `${at}.set.${k}`, 0, 8);
    number(r.set.corner, `${at}.set.corner`, 0, 40);
    number(r.set.opensAt, `${at}.set.opensAt`, 80, 1200);
    const d = r.depth;
    if (d != null && !(Array.isArray(d) ? d.length === 2 && d[0] <= d[1] : Number.isInteger(d) && d >= 0))
      bad('theme.depth', at + '.depth', d, 'a depth, or from and to', 'depth: [1, 3]');
    const w = r.where;
    if (w != null && !(typeof w.field === 'string' && ('is' in w || 'over' in w || 'under' in w)))
      bad('theme.where', at + '.where', w, 'a field, and what it is, or what it is over or under', "{ field: 'size', over: 100 }");
  }
}
const told = (/** @type {any} */ v) => v === undefined ? 'nothing' : typeof v === 'function' ? 'a function'
  : typeof v === 'string' ? `"${v}"` : JSON.stringify(v);
/** every name that a rule may use @param {any} own */
const paintNames = own => [...FILLS, ...INKS, ...LINES, 'kind', 'on-kind', ...FILLS.map(f => 'on-' + f),
  ...CODE.map(c => 'code-' + c), ...Object.keys(own || {})];

/** Checks a theme, freezes it and gives it back. Another can then be from it by its name
 * @param {Theme} theme @returns {Theme} */
function defineTheme(theme) {
  const faults = faultsOf(theme);
  if (faults.length) throw new AtlasError(faults);
  known.set(theme.name, freeze(theme));
  return theme;
}
/** @param {any} o */
function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) for (const v of Object.values(Object.freeze(o))) freeze(v);
  return o;
}

// ---- all of it, for one mode
/** Checks rules that are in no theme, such as those of a plug-in or a page
 * @param {string} name whose they are @param {readonly Rule[]} rules @param {any} own the colors that they may name */
const rulesOf = (name, rules, own) => faultsOf({ name, rules, color: { own } });
/** @param {any} a @param {any} b one level of objects in each other, and the later wins */
function over(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {}))
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && k !== 'on' ? { ...a?.[k], ...v } : v;
  return out;
}
/** What follows from the first colors of a theme, when it does not say it itself @param {any} c all of them so far
 * @param {any} said what this theme says */
function follows(c, said) {
  if (!said || !['ground', 'surface', 'ink'].some(k => said[k])) return c;
  const { ground, surface, ink } = c, put = (/** @type {string} */ k, /** @type {string} */ v) => { if (!said[k]) c[k] = v; };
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
  /** @type {any} */ let w = up ? whole(up, mode, strong) : { color: {}, type: {}, space: {}, shape: {}, open: {}, motion: {}, rules: [] };
  const edges = strong && mode !== 'contrast' && theme.modes?.contrast?.rules;
  for (const part of [theme, theme.modes?.[mode], edges && { rules: edges }]) {
    if (!part) continue;
    /** @type {any} */ const next = { rules: [...w.rules, ...(part.rules || [])] };
    for (const k of ['color', 'type', 'space', 'shape', 'open', 'motion'])
      next[k] = over(w[k], /** @type {any} */ (part)[k]);
    // (the words on a fill belong to that fill: those of the theme it is from are found again)
    const c = /** @type {any} */ (part).color;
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
