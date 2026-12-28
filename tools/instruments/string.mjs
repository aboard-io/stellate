import { material } from './core.mjs';
import { strung } from './strung.mjs';

export function compile(parts, fit, g, shop) {
  const [bow] = g.all('bow');
  return strung(parts, fit, g, shop, 'PHYS', 'dens', ({ block, box, shaft }, channel) => {
    const motion = { channel, move: [0, 0, 9] };
    const at = [-.018, .118, -bow.length/2];
    shaft(bow.of, at, .002, bow.length, 'z', motion);
    shaft(bow.stick, [at[0], .14, at[2]], bow.diameter/2, bow.length, 'z', motion);
    for (const z of [at[2], -at[2]]) block('ebony', [at[0], .13, z], [.012, .022, .016], motion);
    box(bow.stick, [at[0], .13, 0], [.014, .03, bow.length + .016]);
    return { pos: (material(bow.of).hard / material('horsehair').hard) ** .2 };
  });
}
