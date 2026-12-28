import { material } from '../../tools/instruments/core.mjs';
import { section } from '../tube/part.mjs';

export const measure = ({ of, radius, wall, length }) => ({ of, opening: radius-wall, length });

export function resonator(shop, pipe, [x,y,z], ref, fit, i, floor, corners) {
  const hz = 440 * 2 ** ((fit.low + i - 69)/12);
  const length = Math.min(ref.length, 343 / (4*hz)) * (pipe.length/ref.length);
  const { radius:r, wall, of } = pipe, bottom = y-length;
  if (r <= wall || length <= wall || bottom < floor-1e-9) throw Error('Check resonator clearance');
  const bore = 2*(r-wall);
  section(shop,pipe,[x,bottom,z],[[0,bore],[length,bore]],true);
  corners.push([x-r,bottom,z-r], [x+r,y,z+r]);
  // Kinds.cpp STRUCK_FIELDS. On the other keyboards Z controls pickups or stiffness.
  const tube = fit.type === 'STRUCK' && (0x5c0 & (1 << fit.model));
  return { length, posZ: tube ? (r-wall)/ref.opening * (ref.length/pipe.length) : 1,
    damp: (material(ref.of).loss / material(of).loss) ** .12 };
}
