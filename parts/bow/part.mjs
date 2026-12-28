import { material } from '../../tools/instruments/core.mjs';

export function play(shop, bow, ref, { channel, dx, bridge, span }) {
  const { block, box, shaft, lathe } = shop;
  const motion = { channel, move: [0, 0, 9] };
  const x = dx + bridge.x - .11*span, z = bow.length/2;
  const y = bridge.y + bridge.height/2, stick = y+.021;
  shaft(bow.of, [x,y,-z], .002, bow.length, 'z', motion);
  shaft(bow.stick, [x,stick,-z], bow.diameter/2, bow.length, 'z', motion);
  block('ebony', [x,y+.01,z-.022], [.012,.022,.044], motion);
  lathe(bow.stick, [x,y,-z], [[.002,0],[.007,.004],[.003,.021]], motion, null, 'y');
  box(bow.stick, [x,y+.01,0], [.014,.03,bow.length+.014]);
  return { pos: (material(bow.of).hard / material(ref.player).hard) ** .2 };
}
