import { fitted } from './core.mjs';
import { beater } from '../../parts/stick/part.mjs';
import { drumShell } from '../../parts/shell/part.mjs';
import { membrane } from '../../parts/skin/part.mjs';
import { disc } from '../../parts/cymbal/part.mjs';

export function reference(g) {
  const [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')];
  const [hoop] = g.all('hoop');
  return {
    hoop: hoop && { of: hoop.of, wall: hoop.wall, height: hoop.height },
    radius: rim?.radius ?? head.radius, of: head.of, wall: head.wall,
    tension: head.tension, stick: stick.of,
    shell: rim?.of, height: rim?.height, thickness: rim?.wall
  };
}

export function compile(parts, fit, g, shop) {
  const [base] = g.all('frame'), [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')], [hoop] = g.all('hoop');
  const { plank } = shop;
  const r = rim?.radius ?? head.radius, h = base.height + (rim?.height || 0);
  const mounted = !/kick/i.test(fit.name) && shop.hold(rim ? 'legs' : 'cymbal', {
    height: rim ? .70 : 1.04, grip:[0,h,0], seat:[0,rim ? base.height : h+head.rise-.001,0],
    footprint:r+(hoop?.wall || 0), strike:rim && rim.height/2+.04
  });
  if (!mounted) plank(base.of, [0, base.height/2, 0], [base.width, base.height, base.depth]);
  const ref = fit.data;
  let ratio, loss;
  const motion = { channel: 0, move: [0, -.1, 0] };
  if (rim) {
    if (parts[rim.after] !== base || parts[head.after] !== rim || head.type !== 'skin')
      throw Error('Join base, shell and skin');
    if (hoop && parts[hoop.after] !== rim) throw Error('Join hoops to shell');
    loss = drumShell(shop, rim, base.height, hoop, ref);
    ratio = membrane(shop, head, r, h, motion, ref);
  } else {
    if (head.type !== 'cymbal' || parts[head.after] !== base) throw Error('Join cymbal to stand');
    ({ ratio, loss } = disc(shop, head, h, motion, ref));
  }
  const controls = beater(shop, stick, h + (head.rise || head.wall), ref, loss);
  const part = Object.keys(parts).find(id => parts[id] === head);
  return fitted(fit.type, fit.model, { radius: [r] }, [[0,h,0]],
    [{ note: 0, channel: 0, part, ratio, controls }], (_, force) => [force]);
}
