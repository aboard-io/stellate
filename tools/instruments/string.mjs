import { mount } from '../../parts/anchor/part.mjs';
import { play } from '../../parts/bow/part.mjs';
export { reference } from '../../parts/anchor/part.mjs';

export const optional = ['seat'];

export function compile(parts, fit, g, shop) {
  const body = mount(parts, fit, g, shop);
  return body.join({ ...play(shop, g.all('bow')[0], fit.data, body), dens: body.response });
}
