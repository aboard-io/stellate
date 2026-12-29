// Read the actual kit once per catalog build. A zone keeps its original
// frequency and voice. Its pair of controls applies only when struck.
import { readFileSync } from 'node:fs';
import { language } from './spl_tests.mjs';

const source = path => readFileSync(new URL('../ui/spl/' + path, import.meta.url), 'utf8');
export async function modelVoices() {
  const models = JSON.parse(readFileSync(new URL('./model-lab-voices.json', import.meta.url), 'utf8'));
  const kit = models['gm-kit'];
  let inst;
  const result = await language().S88Spl.run(source('instruments/gm-drums.spl'), {
    lib: name => source('libraries/' + name + '.spl'),
    has: id => id === 'design.instrument', check: () => [], whyNot: () => '',
    exec: (_, args) => { inst = args.instrument; },
  });
  if (!result.ok || inst?.zones.length !== 47) throw Error('Incomplete GM drum kit');
  inst.zones.forEach((z, i) => {
    if (z.lo !== 35 + i || z.hi !== z.lo) throw Error('Missing drum note ' + (35 + i));
    // Skins, metal, hand percussion and small percussion.
    z.rackPair = z.lo >= 70 ? 3 : z.lo >= 60 ? 2 :
      [42, 44, 46, 49].includes(z.lo) || z.lo >= 51 ? 1 : 0;
  });
  kit.voice.inst = inst;
  return models;
}
