import { material, speed } from '../../tools/instruments/core.mjs';

export function disc(shop, p, h, motion, ref, inverted = false) {
  const { radius:r, rise, of } = p;
  const lift = inverted ? -rise : rise;
  shop.lathe(of, [0,h,0], [[inverted || p.gauge ? .004 : .002,lift],[r*.2,lift],[r*.3,lift/2],[r,0]], motion, null, 'y');
  // The area-averaged gauge of the tapered bronze sets its mass.
  // Wall remains the fitted thickness used by the plate voice.
  shop.weigh(of, Math.PI*r*r*(p.gauge ?? p.wall));
  shop.box(of, [0,h+lift/2,0], [2*r,rise,2*r]);
  return { ratio: speed(of,ref.of) * (ref.radius/r)**2 * (p.wall/ref.wall),
    loss: material(of).loss/material(ref.of).loss };
}

// The lower bell sits on the stand felt. The clutch grips the top bell
// between two washers, leaving both skirts free to meet at the edge.
export function pair(shop, top, lower, h, motion, ref) {
  const bottom = h-(top.gap || 0), seat = bottom-lower.rise, crown = h+top.rise;
  disc(shop,lower,bottom,null,ref,true);
  shop.shaft('chrome',[0,seat,0],.0035,crown-seat+.055);
  shop.shaft('redFelt',[0,seat,0],.013,.005);
  shop.box('chrome',[0,(seat+crown+.055)/2,0],[.026,crown-seat+.055,.026]);
  for (const y of [crown-.006,crown]) shop.shaft('redFelt',[0,y,0],.012,.006,'y',motion);
  shop.shaft('chrome',[0,crown+.006,0],.009,.019,'y',motion);
  shop.shaft('chrome',[-.02,crown+.018,0],.0025,.04,'x',motion);
  shop.box('chrome',[0,crown+.01,0],[.04,.034,.024]);
  return disc(shop,top,h,motion,ref);
}
