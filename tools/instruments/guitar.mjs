import { material } from './core.mjs';
import { strung } from './strung.mjs';

export function compile(parts, fit, g, shop) {
  const [pick] = g.all('pick'), [string] = g.all('string');
  const bridge = parts[string.over];
  return strung(parts, fit, g, shop, 'GUITAR', 'snap', ({ box, block }, channel) => {
    const at = [bridge.x - pick.at*fit.length, bridge.y + pick.height*.7, -.03];
    const size = [pick.width, pick.height, pick.wall];
    block(pick.of, at, size, { channel, move: [0, 0, 6] });
    box(pick.of, at, size);
    return { pos: (material(pick.of).hard / material('celluloid').hard) ** .25,
      posY: pick.at/.16 };
  });
}
