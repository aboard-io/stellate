import { readJson } from '../kits/shared/assets.mjs';
const patches = await readJson(new URL('../ui/presets/patches.json', import.meta.url));
export function voice(name, notes, steps, level = 85) {
  const patch = patches.find((p) => p.name === name)?.patch;
  if (!patch) throw new Error('Missing instrument ' + name);
  return { name: name.split(',')[0], patch, steps, notes, level };
}
