import { readJson } from '../kits/shared/assets.mjs';
const patches = await readJson(new URL('../ui/presets/patches.json', import.meta.url));
if (!Array.isArray(patches)) throw Error('Invalid patch bank');
/** @type {{name:string;patch:import('../kits/shared/validate.js').JsonObject}[]} */
const bank = patches;
/** @param {string} name @param {import('../kits/composition-kit/index.js').WrittenNote[]} notes @param {number} steps */
export function voice(name, notes, steps, level = 85) {
  const patch = bank.find((p) => p.name === name)?.patch;
  if (!patch) throw new Error('Missing instrument ' + name);
  return { name: name.split(',')[0] ?? name, patch, steps, notes, level };
}
