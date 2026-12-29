import { material, point } from '../../tools/instruments/core.mjs';

// The lathe starts at the bead on a drum, at the handle on an actuator.
export function stick(shop, p, at, axis, motion) {
  const { of, radius:d, length:l } = p;
  let rings = [[.0001,-d],[d,0],[d*.6,d],[d*.45,2*d],[d,l*.3],[d,l],[.0001,l]];
  if (axis === 'x') rings = rings.reverse().map(([r,u]) => [r,l-u]);
  shop.lathe(of, at, rings, motion, null, axis);
  const volume = Math.PI*d*d*l*.86;
  shop.weigh(of, volume);
  const end = [...at];
  end['xyz'.indexOf(axis)] += l;
  shop.bounds(of, [at,end], d);
  return { grams: material(of).density * volume * 1000,
    with: material(of).hard < 10 ? 'RUBBER' : 'WOOD' };
}

export function stroke(shop, p, pivot, arm) {
  if (arm.travel >= p.length || arm.travel + p.radius > pivot[1]) throw Error('Stroke outside reach');
  const reach = Math.sqrt(p.length**2 - arm.travel**2);
  const tip = [reach, pivot[1] - arm.travel - p.radius, 0];
  return { at: point(tip), speed: arm.speed, ...stick(shop, p, pivot, 'x',
    { channel: 0, pivot: point(pivot), tip: -Math.asin(arm.travel/p.length) }) };
}

export function beater(shop, p, surface, ref, loss, x = 0) {
  const lift = Math.min(.05,p.length/2);
  const y = surface + lift + p.radius;
  stick(shop, p, [x,y,0], 'z', { channel: 0, pivot: point([x,y,p.length]), roll: -Math.asin(lift/p.length) });
  return strike(p,ref,loss);
}

export function strike(p,ref,loss) {
  return { pos: (material(p.of).hard/material(ref.stick).hard) ** .2 / loss**.1,
    damp: Math.sqrt(loss) };
}

// Kit graphs have no X binding. Use the acoustic player's actual stick
// and ring inputs (kitPlay, BuiltKind.cpp). Keep the untouched preset exact.
export function bindStrike(op, controls, dial = false) {
  if (op.type !== 'BUILT' || op.inst?.controls?.length) return false;
  const exciter = op.inst?.parts.find(p => p.kind === 'ddsp' &&
    p.set.program >= 159 && p.set.program <= 170);
  if (!exciter) return false;
  const { pos, damp } = controls;
  if (damp !== 1) exciter.set.unison = Math.min(1, exciter.set.unison/damp);
  if (dial || pos !== 1) {
    op.inst.controls = [{ name: 'STRIKE', part: exciter.id, param: 'strike', value: exciter.set.strike }];
    op.pos = Math.min(127, 64 * pos);
  }
  return true;
}
