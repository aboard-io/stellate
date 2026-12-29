// @ts-check
// IS A PLUG-IN WELL MADE? What can be seen of it alone: its name, its parts, and that each has what it needs. What depends on
// the others in the list, such as a name that two have, is seen when an atlas is made of them. MIT
import { FaultError as AtlasError, fault, near } from '../../../command-graph/faults.js';
import { list } from '../../../command-graph/json.js';
import { register } from '../../../command-graph/registry.js';
import { rulesOf } from '../look/theme.js';

const PARTS = ['name', 'version', 'api', 'about', 'needs', 'replaces', 'tokens', 'words', 'rules', 'settings', 'state', 'kinds',
  'layouts', 'lenses', 'overlays', 'commands', 'effects', 'hints', 'views', 'shells', 'start'];
const KIND = ['name', 'color', 'sign', 'is', 'match', 'say', 'read', 'draw', 'bare', 'open'];
/** what every plain object is made from */ const PLAIN = /** @type {unknown} */ (Object.getPrototypeOf({}));
/** what cannot be known of one alone */ const LATER = ['plugin.needs', 'plugin.replaces', 'command.replaces'];

/** Checks a plug-in, freezes it and gives it back. It throws all that is wrong with it at once
 * @type {typeof import('../../../../../types/index.js').definePlugin} */
const definePlugin = p => {
  /** @type {import('../../../../../types/fault.js').Fault[]} */ const faults = [];
  const name = p?.name || 'a plug-in with no name';
  const bad = (/** @type {string} */ code, /** @type {string} */ at, /** @type {string} */ found,
    /** @type {string} */ wanted, /** @type {string} */ repair) => { faults.push(fault(code, `${name}${at}`, found, wanted, repair)); };
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(p?.name || ''))
    bad('plugin.name', ' name', JSON.stringify(p?.name) ?? 'nothing', 'whose it is, a stroke, and what it is', `name: 'acme/review'`);
  if (p?.api !== 1) bad('plugin.api', ' api', JSON.stringify(p?.api) ?? 'nothing', '1', 'api: 1');
  for (const k of /** @type {const} */ (['version', 'about'])) if (typeof p?.[k] !== 'string' || !p[k])
    bad('plugin.' + k, ' ' + k, 'nothing', 'a few words', k === 'version' ? `version: '1.0.0'` : `about: 'Shows …'`);
  for (const k of Object.keys(p || {})) if (!PARTS.includes(k))
    bad('plugin.option', '', `"${k}" is not a part of a plug-in`, PARTS.join(', '), near(k, PARTS) || 'leave it out');
  for (const [n, k] of Object.entries(p?.kinds || {})) for (const q of Object.keys(k)) if (!KIND.includes(q))
    bad('kind.option', ` kinds.${n}`, `"${q}" is not something a kind has`, KIND.join(', '), near(q, KIND) || 'leave it out');
  if (p?.rules) faults.push(...rulesOf(p.name, p.rules, p.tokens?.color));
  try { register([p]); } catch (e) {
    if (!(e instanceof AtlasError)) throw e;
    faults.push(...e.faults.filter(f => !LATER.includes(f.code)));
  }
  if (faults.length) throw new AtlasError(faults);
  return freeze(p);
};
/** @template T @param {T} o plain objects and lists, all the way in @returns {T} */
function freeze(o) {
  if (!o || typeof o !== 'object' || Object.isFrozen(o)) return o;
  const up = /** @type {unknown} */ (Object.getPrototypeOf(o));
  if (!list(o) && up !== PLAIN && up !== null) return o;
  for (const v of /** @type {unknown[]} */ (Object.values(Object.freeze(o)))) freeze(v);
  return o;
}
export { definePlugin };
