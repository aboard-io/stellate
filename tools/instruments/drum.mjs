import { fitted, material, speed } from './core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export function reference(g) {
  const [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')];
  return {
    radius: rim?.radius ?? head.radius, of: head.of, wall: head.wall,
    tension: head.tension, stick: stick.of,
    shell: rim?.of, height: rim?.height, thickness: rim?.wall
  };
}

function hardware(shop, hoop, r, bottom, h) {
  const { of, wall, height, lugs } = hoop;
  if (!Number.isInteger(lugs) || lugs > 32) throw Error('Check tension rods');
  const edge = r + wall;
  for (const y of [bottom, h - height + .004]) {
    shop.lathe(of, [0,y,0], [[r,0],[edge,0],[edge,height],[r,height],[r,0]], null, null, 'y');
    shop.weigh(of, shell(2*r, wall, height));
    for (let i = 0; i < lugs; i++) {
      const a = 2*Math.PI*i/lugs, x = Math.sin(a), z = Math.cos(a);
      const lug = y === bottom ? bottom + .05 : h - .05;
      shop.shaft(of, [edge*x,lug-.015,edge*z], .007, .03);
      shop.shaft(of, [edge*x,Math.min(y,lug),edge*z], .0025, Math.abs(y-lug)+height);
      shop.shaft(of, [edge*x,y,edge*z], .005, height);
    }
  }
}

export function compile(parts, fit, g, shop) {
  const [base] = g.all('frame'), [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')], [hoop] = g.all('hoop');
  const { plank, shaft, lathe, weigh, box } = shop;
  const r = rim?.radius ?? head.radius, h = base.height + (rim?.height || 0);
  plank(base.of, [0, base.height/2, 0], [base.width, base.height, base.depth]);
  const ref = fit.data;
  let ratio, loss;
  const motion = { channel: 0, move: [0, -.1, 0] };
  if (rim) {
    if (parts[rim.after] !== base || parts[head.after] !== rim || head.type !== 'skin')
      throw Error('Join base, shell and skin');
    const inside = r - rim.wall;
    lathe(rim.of, [0, base.height, 0],
      [[r,0],[r,rim.height],[inside,rim.height],[inside,0],[r,0]], null, null, 'y');
    weigh(rim.of, shell(2*inside, rim.wall, rim.height));
    if (hoop) {
      if (parts[hoop.after] !== rim) throw Error('Join hoops to shell');
      hardware(shop, hoop, r, base.height, h);
    }
    const width = 2*(r + (hoop ? hoop.wall + .007 : 0));
    box(rim.of, [0, h-rim.height/2, 0], [width,rim.height,width]);
    shaft(head.of, [0,h,0], r, head.wall, 'y', motion);
    ratio = ref.radius/r * Math.sqrt((head.tension/ref.tension) * (ref.wall/head.wall) *
      (material(ref.of).density/material(head.of).density));
    loss = (material(rim.of).loss/material(ref.shell).loss) *
      (rim.height/ref.height) * (ref.thickness/rim.wall);
  } else {
    if (head.type !== 'cymbal' || parts[head.after] !== base) throw Error('Join cymbal to stand');
    lathe(head.of, [0,h,0], [[.002,head.rise],[r*.2,head.rise],[r*.3,head.rise/2],[r,0]], motion, null, 'y');
    weigh(head.of, Math.PI*r*r*head.wall);
    ratio = speed(head.of,ref.of) * (ref.radius/r)**2 * (head.wall/ref.wall);
    loss = material(head.of).loss/material(ref.of).loss;
  }
  const rise = head.rise || head.wall;
  box(head.of, [0,h+rise/2,0], [2*r,rise,2*r]);
  const y = h + rise + .05 + stick.radius, d = stick.radius;
  const pivot = [0,y+.04,stick.length];
  const strike = { channel: 0, pivot: shop.point(pivot), roll: -Math.atan(.05/stick.length) };
  lathe(stick.of, [0,y,0], [[.0001,-d],[d,0],[d*.6,d],[d*.45,2*d],
    [d,stick.length*.3],[d,stick.length],[.0001,stick.length]], strike, null, 'z');
  weigh(stick.of, Math.PI*d*d*stick.length*.86);
  shop.bounds(stick.of, [[0,y,0],[0,y,stick.length]], d);
  const controls = { pos: (material(stick.of).hard/material(ref.stick).hard) ** .2 / loss**.1,
    damp: Math.sqrt(loss) };
  const part = Object.keys(parts).find(id => parts[id] === head);
  return fitted(fit.type, fit.model, { radius: [r] }, [[0,h,0]],
    [{ note: 0, channel: 0, part, ratio, controls }], (_, force) => [force]);
}
