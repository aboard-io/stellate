// Read the actual kit once per catalog build. Keep the original oscillator as a fallback for each
// zone. Skin index, tuning ratio and damping follow MIDI keys 35–81.
// The clap, vibraslap, whistles and cuicas have no corresponding skin.
import { readFileSync } from 'node:fs';
import { language } from './spl_tests.mjs';

const source = path => readFileSync(new URL('../ui/spl/' + path, import.meta.url), 'utf8');
const skins = [
  [8], [9], [15], [10], null, [11, 1.05], // kicks through electric snare
  [14, .78], [16], [14], [16, .9, .65], [13, .8], [17],
  [13, .94], [13, 1.14], [19], [13, 1.37], // upper toms and crash
  [18], [19, .86], [18, 1.6], [7], [19, 1.25], [25], [19, 1.1], null, [18, .9],
  [1, 1.18], [1, .87], [0, 1.18, .85], [0], [0, .78], // bongos and congas
  [40, 1.15], [40, .86], [27], [27, .74], [6, .92], [6, 1.15],
  null, null, [33, 1.07, .72], [33, .89], [23], [24, 1.13], [24, .83],
  null, null, [26, 1, .95], [26],
];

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
    z.player = 50;
    if (skins[i]) {
      const [skin, tune = 1, damp = .5] = skins[i];
      z.struck = { skin, tune, damp };
    }
    if ([42, 44, 46].includes(z.lo)) z.chokeGroup = 1;
    // Skins, metal, hand percussion and small percussion.
    z.rackPair = z.lo >= 70 ? 3 : z.lo >= 60 ? 2 :
      [42, 44, 46, 49].includes(z.lo) || z.lo >= 51 ? 1 : 0;
  });
  kit.voice.inst = inst;
  return models;
}
