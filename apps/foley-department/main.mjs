import { song } from '../../kits/composition-kit/index.mjs';
import { drop } from '../../kits/physics-kit/index.mjs';
import { voice } from '../voices.mjs';
export const initial = { surface: 'wood', height: 65, bounce: 66, bpm: 96 };
export const motion = (s, time) =>
  drop({ height: 0.1 + 0.023 * s.height, velocity: 0 }, time, { bounce: s.bounce * 0.008 });
export function project(s) {
  const names = { wood: 'Struck string, built', metal: 'Bowed plate, built', skin: 'Kettle drum, built' };
  const impacts = new Map();
  for (const hit of motion(s, 480 / s.bpm).hits) {
    const step = Math.round((hit.time * s.bpm) / 15);
    if (step < 32 && !impacts.has(step))
      impacts.set(step, {
        s: step,
        l: 1,
        n: { wood: 53, metal: 72, skin: 45 }[s.surface],
        v: Math.min(125, Math.ceil(hit.speed * 20)),
      });
  }
  return song('Gravity study', [voice(names[s.surface], [...impacts.values()], 32)], s.bpm);
}
export function panel(s, ui) {
  return [
    ui.choices('surface', 'Landing surface', [
      ['wood', 'Wood'],
      ['metal', 'Metal'],
      ['skin', 'Drum'],
    ]),
    ui.slider('height', 'Drop height'),
    ui.slider('bounce', 'Rebound'),
    ui.h('p', null, 'Contacts are scored to the nearest sixteenth. Softer bounces make quieter notes.'),
  ];
}
export const choices = { surface: ['wood', 'metal', 'skin'] };
