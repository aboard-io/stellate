import { fitted, groups, material, point } from '../../tools/instruments/core.mjs';
import { pitch } from '../../tools/instruments/strung.mjs';
import { degreeAt, keyCap } from '../../tools/instruments/keys.mjs';

export const optional = ['length'];

export function reference(g) {
  const [{ of, length, diameter }] = g.all('string');
  return { of, length, diameter, hammer: g.all('hammer')[0].of };
}

export function compile(parts, fit, g, shop) {
  const [frame] = g.all('frame'), strings = g.all('string');
  const { width, height, depth, wall, of } = frame;
  const { plank, block, shaft } = shop;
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
      keyCap(shop, key, pivot, i, !Number.isInteger(k));
      const root = [x,height+.04,.036];
      const motion = { channel: i, pivot: point(root),
        roll: -Math.asin((root[2]-h.radius)/h.length) };
      shaft(h.stick, root, .002, h.length, 'y', motion);
      block(h.of, [x,root[1]+h.length,root[2]], [.011,.02,2*h.radius], motion);
      shaft(p.of, [x,height,0], p.diameter/2, p.length, 'y',
        { channel: i, move: [0,0,-.06] });
      corners.push([u-key.width/2,height,-.001],[u+key.width/2,height+p.length,.06+key.length]);
      outlets.push([x,height,0]);
      voices.push({ note: fit.low+i, part: p.bank+p.index, channel: i,
        ratio: pitch(p,p.length,fit.data),
        controls: { pos: (material(h.of).hard/material(fit.data.hammer).hard)**.15 } });
    }
    shop.bounds(of, corners, 0);
  });
  return fitted(fit.type, fit.model, { lengths: strings.map(p => p.length) },
    outlets, voices, (note, force) => {
      const i = Math.max(0,Math.min(strings.length-1,note-fit.low));
      return voices.map(v => v.channel === i ? force : 0);
    });
}
