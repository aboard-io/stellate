// Compile the same SPL and load the same panel descriptions as the rack page.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { R, file, lib } from './hosts-kit.mjs';
const need = createRequire(import.meta.url);
export const racks = JSON.parse(readFileSync(new URL('../ui/spl/racks.json', import.meta.url))).racks;
export async function patches(id) {
  const b = await R.run(file(id), { lib });
  if (!b.ok) throw Error('SPL ' + b.line + ' ' + b.error);
  return b.built;
}
for (const name of ['lettering', 'parts', 'keybed', 'rack-faces', 'switchback-art', 'rack-dress', 'hundred-panel', 'rack-panel',
  'classic-line', 'classic-panel', 'classic-drums', 'drum-beats', 'drum-bench', 'reach', 'display', 'scene', 'classic-hands', 'classic-lay', 'classics/pictured'])
  need('../ui/kit/' + name + '.js');
for (const name of readdirSync(new URL('../ui/kit/classics/', import.meta.url))) need('../ui/kit/classics/' + name);
for (const name of ['tape-studio', 'tape-stuffs', 'tape-materials', 'tape-batch', 'tape-room', 'table/solid', 'table/stand']) need('../ui/' + name + '.js');
need('../ui/room/synth-look-panel.js');
need('../ui/room/synth-look-parts.js');
need('../ui/room/synth-look.js');
