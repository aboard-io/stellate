import { fitted, groups } from './core.mjs';
import { wire } from '../../parts/string/part.mjs';
import { degreeAt, keyCap, keyFrame } from '../../parts/key/part.mjs';
import { hammer, hardness } from '../../parts/hammer/part.mjs';

export const inline = true;
export const optional = ['length'];

export function reference(g,parts,fit) {
  const [{ of, length, diameter }] = g.all('string');
  return { of, length:fit.scale ?? length, diameter, hammer: g.all('hammer')[0].of };
}

export function compile(parts, fit, g, shop) {
  const [frame] = g.all('frame'), strings = g.all('string');
  if (strings.length<2 || g.all('key').length!==strings.length || g.all('hammer').length!==strings.length)
    throw Error('Pair every wire with a key and a hammer');
  const { width, height, depth, wall, of } = frame;
  const { plank } = shop;
  const top = height + Math.max(...strings.map(p => p.length));
  // Closed steel sections take the string load. The wooden keybed
  // stops between the columns, outside the plane of the wires.
  const post = .12, gauge = .005, beam = .20;
  const spread = width-2*post-.04;
  const steel = 'springSteel';
  if (spread <= 0 || depth < post || height <= beam+wall) throw Error('Check harp clearance');
  const run = top-height;
  const inertia = (post**4-(post-2*gauge)**4)/12;
  const critical = Math.PI**2*210e9*inertia/run**2;
  const pull = strings.length*(fit.pull ?? 800);
  // Even a concentrated midspan load must stay below the assumed
  // 250 MPa yield stress at three times nominal pull.
  const section = (post*beam**3-(post-2*gauge)*(beam-2*gauge)**3)/(6*beam);
  const bending = pull*(width-post)/(4*section);
  if (2*critical<3*pull || 3*bending>250e6) throw Error('Use a stiffer frame for this string load');
  function member(at,size,axis) {
    const [a,b]=size.filter((_,i)=>i!==axis);
    shop.add(steel,at,{size:shop.point(size)});
    shop.weigh(steel,size[axis]*(a*b-(a-2*gauge)*(b-2*gauge)));
    shop.box(steel,at,size);
  }
  plank(of,[0,wall/2,0],[width,wall,depth]);
  for (const side of [-1,1])
    member([side*(width-post)/2,(top+wall+beam)/2,0],[post,top+beam-wall,post],1);
  for (const y of [height-beam/2,top+beam/2])
    member([0,y,0],[width-2*post,beam,post],0);
  plank(of,[0,height-wall/2-.01,(depth/2+post/2)/2],[width-2*post,wall,(depth-post)/2]);
  plank(of,[0,height+.04,.036],[width-2*post,.012,.012]);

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
      keyCap(shop, key, pivot, i, !Number.isInteger(k), corners, .019);
      shop.block(h.stick,[(x+u)/2,height+.01,.048],[Math.abs(x-u)+.007,.006,.025],{channel:i,pivot:shop.point(pivot),roll:.06});
      shop.shaft(h.stick,[x,height+.01,.036],.002,.0228,'y',{channel:i,move:[0,.12,0]});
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
