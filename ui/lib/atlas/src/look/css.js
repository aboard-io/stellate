// @ts-check
// A THEME AS CSS: the custom properties that the pages are styled with, from the same colors that the map is drawn with.
// Lists, sheets, windows and forms read these and have no colors, sizes or fonts of their own. It works on an element that it
// is given, and touches nothing else. MIT
import { isColor } from './color.js';
import { compile } from './compile.js';

/** @typedef {import('./compile.js').Look} Look */
/** the six steps of type by what they are for, and how much larger what is read in a page is */
const SIZES = ['note', 'text', 'name', 'title', 'figure', 'display'];

/** @param {Look} look @returns {Record<string, string>} */
function variables(look) {
  const { colors: c, type, shape, space } = look, { corner, edge } = shape;
  /** @type {Record<string, string>} */ const out = { scheme: look.dark ? 'dark' : 'light' };
  const names = ['ground', 'surface', 'well', 'track', 'line', 'ink', 'soft', 'edge', 'focus', 'accent', 'good', 'warn', 'bad',
    'live', 'mark'];
  for (const k of names) out['color-' + k] = c[k];
  for (const [k, v] of Object.entries(c.on)) out['color-on-' + k] = v;
  for (const [k, v] of Object.entries(c.code)) out['color-code-' + k] = v;
  for (const [k, v] of Object.entries(c.own)) if (isColor(/** @type {any} */ (v).value))
    out['color-' + cssName(k)] = /** @type {any} */ (v).value;
  // (a call has faces on it, and faces are looked at on something dark)
  out['color-stage'] = look.dark ? c.surface : c.ink;
  out['type-text'] = type.text;
  out['type-code'] = type.code;
  SIZES.forEach((k, i) => { out['type-size-' + k] = px(type.steps[i]); });
  out['type-size-read'] = px(Math.max(16, type.steps[2] + 2));
  out['type-line'] = String(type.line);
  out['type-tracking'] = type.tracking.heading + 'em';
  out['type-case'] = type.case.heading === 'upper' ? 'uppercase' : 'none';
  for (const [k, v] of Object.entries(type.weight)) out['type-weight-' + k] = String(v);
  // (the signs of the parts of a file have the colors of paper, and are lit on a dark ground)
  out.part = look.dark ? '45%' : '100%';
  // (a map may do without edges. A field or a button may not)
  const line = Math.max(1, edge);
  /** corners grow with what they are on, and a theme with none has none anywhere */
  const round = (/** @type {number} */ more) => px(corner && corner + more);
  Object.assign(out, { 'shape-corner-small': round(0), 'shape-corner': round(4), 'shape-corner-large': round(8),
    'shape-corner-round': corner ? '999px' : '0px', 'shape-edge': px(line), 'shape-edge-strong': px(line * 2),
    'shape-focus': '3px', 'space-pad': px(space.pad), 'space-target': px(space.target),
    'shape-lift': shape.lift ? `0 8px 28px rgb(0 0 0 / ${look.dark ? Math.min(1, shape.lift * 4) : shape.lift})` : 'none' });
  return Object.fromEntries(Object.entries(out).map(([k, v]) => ['--za-' + k, v]));
}
/** Escape punctuation and the escape character itself @param {string} name */
const cssName = name => name.replace(/[^a-z0-9-]/gi, c => '_' + c.charCodeAt(0).toString(16) + '_');
const px = (/** @type {number} */ n) => n + 'px';

/** one rule of css with all of it, for a page that is made before any script runs @param {Look} look
 * @param {string} selector */
const sheetOf = (look, selector) =>
  `${selector} {\n${Object.entries(variables(look)).map(([k, v]) => `  ${k}: ${v};\n`).join('')}}\n`;
/** The grounds that a page may name, for a page with no theme on it. look.css is this, written down
 * (tests/atlas-look.test.mjs) */
const grounds = () => '/* Made from src/themes by `node tests/atlas-look.test.mjs --write`. Do not change it by hand */\n'
  + /** @type {const} */ ([['paper', 'light'], ['white', 'light'], ['black', 'dark']]).map(([name, mode]) => {
    const page = ':root:not([data-za-theme])', here = `[data-ground="${name}"]`;
    return sheetOf(compile(name, mode), `${name === 'paper' ? ':root' : page + here}, ${page} ${here}`);
  }).join('');

/** Puts a look on an element, and gives back what takes it off again. On the root it is on the whole page
 * @param {HTMLElement} el @param {Look} look */
function dress(el, look) {
  const root = el.ownerDocument.documentElement, all = variables(look);
  const was = Object.keys(all).map(k => /** @type {const} */ ([k, el.style.getPropertyValue(k)]));
  const before = root.dataset.zaTheme;
  for (const [k, v] of Object.entries(all)) el.style.setProperty(k, v);
  if (el === root) root.dataset.zaTheme = look.name;
  return () => {
    for (const [k, v] of was) v ? el.style.setProperty(k, v) : el.style.removeProperty(k);
    if (el !== root) return;
    if (before) root.dataset.zaTheme = before;
    else delete root.dataset.zaTheme;
  };
}

export { cssName, dress, grounds, sheetOf, variables };
