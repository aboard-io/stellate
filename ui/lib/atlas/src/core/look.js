// @ts-check
// WHAT A THING LOOKS LIKE: which row of the look's table is its own (src/look/compile.js), and which sign. Here are the kinds
// that the map knows by itself; every color is the theme's. No page in it. MIT
import { STATE, compile, lookOn } from '../look/compile.js';
import { isColor, lum, mix } from '../look/color.js';
import { default as paper } from '../themes/paper.js';

/** @typedef {import('../look/compile.js').Look} Look */
/** @typedef {import('../look/compile.js').Row} Row */
/** the grounds that a setting names @type {Record<string, string>} */
const GROUND = { paper: '#e9ebea', white: '#ffffff', black: '#000000' };
/** WHAT A FILE IS MADE OF: for each kind of part its sign, its color in `paper` and its word. They are letters and not
 * pictures, so that anything can draw them @type {Record<string, [sign: string, color: string, word: string]>} */
const PARTS = Object.fromEntries(Object.entries({
  function: ['\u0192', 'Function'], class: ['C', 'Class'], const: ['=', 'Constant'], command: ['\u203a', 'Command'],
  def: ['\u0192', 'Definition'], rule: ['.', 'Rule'], section: ['\u00a7', 'Section'], method: ['m', 'Method'],
  call: ['()', 'Call'], type: ['T', 'Type'], test: ['\u2713', 'Test'], heading: ['#', 'Heading'], text: ['\u00b6', 'Text'],
  list: ['\u2261', 'List'], table: ['\u229e', 'Table'], quote: ['\u201c', 'Quote'], 'code-block': ['<>', 'Code'],
  object: ['{}', 'Object'], value: ['\u2022', 'Value'], record: ['\u2022', 'Values'], range: ['\u2026', 'Range'],
  block: ['\u2013', 'Lines'],
}).map(([kind, [sign, word]]) => [kind, [sign, paper.color?.kinds?.[kind] || '', word]]));
const FILES = new Set(['code', 'doc', 'data']);

/** a look, from what a host says: a look, a ground by its name, or a color @param {any} ground @param {Look} [was] */
const lookFor = (ground, was) => ground?.rows ? /** @type {Look} */ (ground)
  : GROUND[ground] ? lookOn(GROUND[ground]) : isColor(ground) ? lookOn(ground) : was || lookOn(GROUND.paper);
/** the ink that is read on a color, on paper @param {string} c */
const inkOn = c => lookOn(GROUND.white).inkOn(c);

/** what stands for many kinds in a rule @param {string} kind @param {boolean} holds there are things in it */
const sortOf = (kind, holds) => PARTS[kind] ? 'part' : !holds ? 'leaf' : FILES.has(kind) ? 'file' : 'folder';

/** The sign of a kind of thing is by its name where the kind begins, and is not said again inside it. A rule may say
 * another, or none
 * @param {{ icon?: (like: string) => string, look: Look }} o @param {{ c: any, kids: any[] }} h what it is in
 * @param {number} i @param {number} depth */
function signOf({ icon, look }, { c, kids }, i, depth) {
  const kind = c.kinds[c.kind[i]], { sign } = look.moves(kind, sortOf(kind, !!(kids[i]?.length || c.more[i] & 1)), depth);
  if (sign === null) return '';
  if (sign) return PARTS[sign] ? 'part:' + sign : icon?.(sign) ? sign : '';
  if (PARTS[kind]) return 'part:' + kind;
  // (a source that does not say what a thing is like has it by its kind)
  const { like: of = c.kind, likes = c.kinds } = c, like = of !== c.kind && !of[i] ? '' : likes[of[i]];
  if (!like || !icon?.(like)) return '';
  return c.up[i] < 0 || of[c.up[i]] !== of[i] ? like : '';
}

/** How a thing is drawn. Inside a file the ground is a sheet, edged in the file's color, and its parts are tinted by what they
 * are: one sees that this is code, and what of it. holds: there are things in it, here or to be asked for
 * @param {Look} look @param {{ color: string, kind: string, holds: boolean, open: number, depth: number, layer: number,
 *   heat: number, state?: number, of?: (field: string) => unknown }} n @returns {Row} */
const lookOf = (look, n) => look.rows[look.number({ ...n, color: n.color || (n.kind ? '' : look.colors.own.nothing.value),
  sort: sortOf(n.kind, n.holds) })];

export { GROUND, PARTS, STATE, compile, inkOn, lookFor, lookOf, lum, mix, signOf, sortOf };
