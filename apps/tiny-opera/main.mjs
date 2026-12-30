import { song } from '../../kits/composition-kit/index.mjs';
import { voice } from '../voices.mjs';
export const initial = {
  bpm: 84,
  line1: 'Who woke the sea',
  line2: 'I heard it call',
  line3: 'The moon fell in',
};
const roles = ['Tenor', 'Soprano', 'Baritone'];
/** @param {typeof initial} s */
export function project(s) {
  return song(
    'Moonfall',
    roles.map((name, i) => {
      const words = ([s.line1,s.line2,s.line3][i] ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
      const notes = words.map((w, j) => {
        /** @param {number} k */
        const tick = (k) => Math.floor((16 * k) / words.length);
        return {
          s: i * 16 + tick(j),
          w,
          n: ([55, 69, 48][i] ?? 0) + ([0, 3, 7, 2, 5, 3, 2, 0][j] ?? 0),
          l: tick(j + 1) - tick(j),
          v: 95,
        };
      });
      return voice(name + ', sung', notes, 48);
    }),
    s.bpm,
  );
}
/** @param {typeof initial} _s @param {import('../contracts.js').Panel} ui */
export function panel(_s, ui) {
  return [
    ...roles.map((name, i) => ui.text('line' + (i + 1), name)),
    ui.h('p', null, 'One bar per singer. Up to eight words per line. Leave a line blank for silence.'),
  ];
}
