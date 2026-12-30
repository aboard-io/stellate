// @ts-check
// THE LOOK OF AN ATLAS, from its options: the theme, its mode, the colors and rules of plug-ins, the page's own rules, and how
// dense it is. The map, the lists and the windows all take their colors from the one that is made here. MIT
import { FaultError as AtlasError, fault, near } from '../../../command-graph/faults.js';
import { compile } from '../look/compile.js';
import { defineTheme, rulesOf, themeNames, themeOf } from '../look/theme.js';

/** @typedef {import('../look/compile.js').Look} Look */
/** @typedef {import('../look/compile.js').Said} Said */
/** @typedef {import('../../../../../types/plugin.js').Plugin} Plugin */
/** @typedef {import('../../../../../types/theme.js').Theme} Theme */
/** @typedef {import('../../../../../types/theme.js').Mode} Mode */
/** @typedef {import('../../../../../types/theme.js').Rule} Rule */
/** @typedef {import('../../../../../types/theme.js').OwnColor} OwnColor */
const MODES = ['auto', 'light', 'dark', 'contrast'], DENSE = ['roomy', 'normal', 'dense'];

/** what a word must be one of @param {string} at @param {string | undefined} found @param {readonly string[]} list */
function oneOf(at, found, list) {
  if (found === undefined || list.includes(found)) return;
  throw new AtlasError([fault('atlas.option', at, `"${found}"`, 'one of ' + list.join(', '),
    `'${near(String(found), list) || list[0]}'`)]);
}
/** the theme that was given, or the one of that name @param {Theme | string} [theme] */
function themeFor(theme = 'paper') {
  if (typeof theme === 'object') return themeOf(theme.name) === theme ? theme : defineTheme(theme);
  const got = themeOf(theme), names = themeNames();
  if (got) return got;
  throw new AtlasError([fault('atlas.theme', 'theme', `there is no theme "${theme}" here`, 'one of ' + names.join(', '),
    near(String(theme), names) ? `theme: '${near(String(theme), names)}'` : `import it from zoom-atlas/themes/${theme}, and give that`)]);
}
/** The colors and the rules of plug-ins, with the whole names that they have outside. In a plug-in its color is `waiting`
 * @param {readonly Plugin[]} use */
function added(use) {
  /** @type {Record<string, OwnColor>} */ const own = {};
  /** @type {Said[]} */ const rules = [];
  /** @type {import('../../../../../types/fault.js').Fault[]} */ const faults = [];
  for (const p of use) {
    const colors = p.tokens?.color || {}, whole = (/** @type {string} */ name) => name in colors ? p.name + ':' + name : name;
    faults.push(...rulesOf(p.name, p.rules || [], colors));
    for (const [k, v] of Object.entries(colors)) own[whole(k)] = v;
    (p.rules || []).forEach((rule, at) => {
      const set = { ...rule.set };
      for (const k of /** @type {const} */ (['fill', 'over', 'ink', 'edge'])) { const name = set[k]; if (name) set[k] = whole(name); }
      rules.push({ from: p.name, at, rule: /** @type {Rule} */ ({ ...rule, set }) });
    });
  }
  if (faults.length) throw new AtlasError(faults);
  return { own, rules };
}

/** @param {Pick<import('../../../../../types/atlas.js').AtlasOptions, 'theme' | 'mode' | 'rules' | 'density'>} o
 * @param {readonly Plugin[]} use the plug-ins, those that come with the library first
 * @param {{ dark: boolean, strong: boolean, ramp?: readonly string[] | undefined, met?: Map<string, number> | undefined }} at what the system asks for, and which colors kinds
 *   had in the look before @returns {Look} */
function lookFrom(o, use, { dark, strong, met, ramp }) {
  oneOf('mode', o.mode, MODES);
  oneOf('density', o.density, DENSE);
  const theme = themeFor(o.theme), { own, rules } = added(use), mine = o.rules || [];
  const wrong = rulesOf('the option rules', mine, { ...own, ...theme.color?.own });
  if (wrong.length) throw new AtlasError(wrong);
  const auto = !o.mode || o.mode === 'auto', mode = o.mode && o.mode !== 'auto' ? o.mode : dark ? 'dark' : strong ? 'contrast' : 'light';
  const look = compile(theme, mode, { ...met && { met }, ...ramp && { ramp }, ...o.density && { density: o.density }, own, strong: auto && strong,
    rules: [...rules, ...mine.map((rule, at) => ({ from: 'rules', at, rule }))] });
  for (const { set } of look.rules) {
    if (!('layout' in set) || !set.layout) continue;
    if (!use.some(p => Object.keys(p.layouts || {}).some(n => p.name + ':' + n === set.layout)))
      throw new AtlasError([fault('atlas.layout', 'rules', set.layout,
        'a registered layout', "layout: 'zoom-atlas/layouts:rows'")]);
  }
  return look;
}
export { lookFrom };
