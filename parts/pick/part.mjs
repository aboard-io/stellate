import { material } from '../../tools/instruments/core.mjs';

export function play(shop, pick, ref, { channel, dx, bridge, span }) {
  const { block, box } = shop;
  const at = [dx + bridge.x - pick.at*span, bridge.y + pick.height*.7, -.03];
  const size = [pick.width, pick.height, pick.wall];
  block(pick.of, at, size, { channel, move: [0, 0, 6] });
  box(pick.of, at, size);
  return { pos: (material(pick.of).hard / material(ref.player).hard) ** .25,
    posY: pick.at/ref.at };
}
