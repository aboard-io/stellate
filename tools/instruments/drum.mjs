import { fitted, material, speed } from './core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export function compile(parts, fit, g, shop) {
  const [base] = g.all('frame'), [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')];
  const { plank, shaft, lathe, weigh, box } = shop;
  const r = rim?.radius ?? head.radius, h = base.height + (rim?.height || 0);
  plank(base.of, [0, base.height/2, 0], [base.width, base.height, base.depth]);
  let ratio, loss;
  const motion = { channel: 0, move: [0, -.1, 0] };
  if (rim) {
    if (parts[rim.after] !== base || parts[head.after] !== rim || head.type !== 'skin')
      throw Error('Join base, shell and skin');
    const inside = r - rim.wall;
    lathe(rim.of, [0, base.height, 0], [[r,0],[r,rim.height],[inside,rim.height],[inside,0],[r,0]], null, null, 'y');
    weigh(rim.of, shell(2*inside, rim.wall, rim.height));
    box(rim.of, [0, h-rim.height/2, 0], [2*r,rim.height,2*r]);
    shaft(head.of, [0,h,0], r, head.wall, 'y', motion);
    ratio = .15/r * Math.sqrt(head.tension * .0005/head.wall *
      material('calfskin').density/material(head.of).density);
    loss = material(rim.of).loss/material('maplePly').loss * rim.height/.24 * .007/rim.wall;
  } else {
    if (head.type !== 'cymbal' || parts[head.after] !== base) throw Error('Join cymbal to stand');
    lathe(head.of, [0,h,0], [[.002,head.rise],[r*.2,head.rise],[r*.3,head.rise/2],[r,0]], motion, null, 'y');
    weigh(head.of, Math.PI*r*r*head.wall);
    ratio = speed(head.of,'bronze') * (.19/r)**2 * head.wall/.0015;
    loss = material(head.of).loss/material('bronze').loss;
  }
  const rise = head.rise || head.wall;
  box(head.of, [0,h+rise/2,0], [2*r,rise,2*r]);
  const y = h + rise + .05 + stick.radius;
  shaft(stick.of, [0,y,0], stick.radius, stick.length, 'z', { channel: 0, move: [0,-5,0] });
  shop.bounds(stick.of, [[0,y,0],[0,y,stick.length]], stick.radius);
  const controls = { pos: (material(stick.of).hard/material('maple').hard) ** .2 / loss**.1,
    damp: Math.sqrt(loss) };
  const part = Object.keys(parts).find(id => parts[id] === head);
  return fitted('PHYS', fit.model, { radius: [r] }, [[0,h,0]],
    [{ note: 0, channel: 0, part, ratio, controls }], (_, force) => [force]);
}
