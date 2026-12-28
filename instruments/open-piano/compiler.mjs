import { fitted, groups } from '../../tools/instruments/core.mjs';
import { wire } from '../../parts/string/part.mjs';
import { degreeAt, keyCap, keyFrame } from '../../parts/key/part.mjs';
import { hammer, hardness } from '../../parts/hammer/part.mjs';

export const optional = ['length'];

export function reference(g) {
  const [{ of, length, diameter }] = g.all('string');
  return { of, length, diameter, hammer: g.all('hammer')[0].of };
}

export function compile(parts, fit, g, shop) {
  const [frame] = g.all('frame'), strings = g.all('string');
  const { width, height, depth, wall, of } = frame;
  const { plank } = shop;
  const top = height + Math.max(...strings.map(p => p.length));
  const spread = width - 3*wall;
  plank(of, [0,wall/2,0], [width,wall,depth]);
  for (const side of [-1,1])
    plank(of, [side*(width-wall)/2,top/2,0], [wall,top,wall]);
  plank(of, [0,height-wall/2,0], [width,wall,depth]);
  plank(of, [0,top+wall/2,0], [width,wall,wall]);

  const voices = [], outlets = [];
  groups(strings, 5, group => {
    const corners = [];
    for (const p of group) {
      const i = voices.length, h = parts[p.after], key = parts[h.after];
      if (h.type !== 'hammer' || key.type !== 'key' || parts[key.after] !== frame)
        throw Error('Join frame, keys, hammers and wires');
      const x = spread*(i/(strings.length-1)-.5);
      const k = degreeAt(i), u = spread*(k/degreeAt(strings.length-1)-.5);
      const pivot = [u,height+.01,.06];
      keyCap(shop, key, pivot, i, !Number.isInteger(k), corners);
      hammer(shop,h,[x,height+.04,.036],i,true,corners);
      const ratio = wire(shop, p, [[x,height,0],[x,height+p.length,0]], i, fit.data, corners);
      outlets.push([x,height,0]);
      voices.push({ note: fit.low+i, part: p.bank+p.index, channel: i,
        ratio,
        controls: { pos: hardness(h,fit.data.hammer) } });
    }
    shop.bounds(of, corners, 0);
  });
  return fitted(fit.type, fit.model, { lengths: strings.map(p => p.length) },
    outlets, voices, (note, force) => keyFrame(strings.length, fit.low, note, force));
}
