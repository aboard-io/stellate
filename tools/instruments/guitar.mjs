import { mount } from '../../parts/anchor/part.mjs';
import { play } from '../../parts/pick/part.mjs';
export { reference } from '../../parts/anchor/part.mjs';

export const optional = ['seat','contour'];

export function compile(parts, fit, g, shop) {
  const body = mount(parts, fit, g, shop);
  return body.join({ ...play(shop, g.all('pick')[0], fit.data, body), snap: body.response });
}
