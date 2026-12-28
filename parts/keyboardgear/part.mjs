import { material } from '../../tools/instruments/core.mjs';

export const reference = g=>g.all('keyboardgear').map(({of,radius,gap})=>({of,radius,gap}));

// At fixed driving speed, a larger driven gear slows the generator.
// Use the existing percussion and drive controls for pickup response.
export function gear(shop,p,at,stock) {
  const [x,y,z] = at;
  shop.shaft(p.of,at,p.radius,p.wall,'x');
  shop.shaft('springSteel',[x+.004,y,z],.028,.002,'x');
  shop.shaft('copper',[x+.005,y+.028+p.gap,z],.005,.019);
  const ratio = stock.radius/p.radius;
  const coupling = (stock.gap/p.gap)**.5*(material(stock.of).loss/material(p.of).loss)**.05;
  return {part:p.bank+p.index,at,ratio,controls:{posY:ratio**.5*coupling,snap:ratio*coupling}};
}
