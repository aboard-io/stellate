import { reference as base } from '../anchor/part.mjs';
import { coupling } from '../bridge/part.mjs';
import { material, speed } from '../../tools/instruments/core.mjs';

export function reference(g,p) {
  const { of,wall,tension } = p.face;
  const b = p.box;
  return { ...base(g,p), skin:{of,wall,tension}, shell:{of:b.of, radius:b.radius, height:b.height, wall:b.wall} };
}

export function response(p,ref) {
  const a = p.face, b = ref.skin, c = p.box, d = ref.shell;
  const skin = Math.sqrt((a.tension/b.tension)*(b.wall/a.wall)*(material(b.of).density/material(a.of).density));
  const shell = speed(c.of,d.of)*(c.wall/d.wall)*(d.radius/c.radius)*(d.height/c.height);
  const loss = ((material(a.of).loss/material(b.of).loss)*(material(c.of).loss/material(d.of).loss))**.12;
  return { body:Math.sqrt(skin*shell)*coupling(p.bridge,ref.bridge), loss };
}
