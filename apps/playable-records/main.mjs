import { song } from '../../kits/composition-kit/index.mjs';
import { voice } from '../voices.mjs';
export const initial = { bpm: 118, bass: 74, keys: 53, drums: 76, lead: 50 };
/** @type {[keyof typeof initial,string,number[],number][]} */
const parts = [
  ['bass', 'Pickup bass', [36, 36, 43, 39, 34, 34, 41, 38], 4],
  ['keys', 'Plucked string', [63, 67, 70, 67, 65, 63, 62, 65], 4],
  ['drums', 'Kettle drum', [43, 0, 55, 43, 0, 43, 55, 0, 43, 0, 55, 0, 43, 43, 55, 48], 2],
  ['lead', 'Reed pipe', [0, 72, 75, 79, 0, 77, 74, 70], 4],
];
/** @param {typeof initial} s */
export function project(s) {
  return song(
    'Lampblack',
    parts.map(([key, name, pitches, stride]) =>
      voice(
        name + ', built',
        pitches.flatMap((n, i) => (n ? [{ n, s: stride * i, l: stride - 1, v: i % 2 ? 78 : 98 }] : [])),
        32,
        s[key],
      ),
    ),
    s.bpm,
  );
}
/** @param {typeof initial} _s @param {import('../contracts.js').Panel} ui */
export function panel(_s, ui) {
  return [
    ...parts.map(([key, name]) => ui.slider(key, name)),
    ui.action('Copy playable link', { id: 'share' }, { symbol: 'link' }),
  ];
}
