import { fitted, groups, speed, material } from '../../tools/instruments/core.mjs';
import { measure, resonator } from '../resonator/part.mjs';
import { hardness } from '../hammer/part.mjs';
import { keyFrame } from '../key/part.mjs';

export function reference(g, parts) {
  const mallets = g.all('mallet');
  const bars = g.all('bar').map(({ of, length, height, after }, i) => ({
    of, length, height, head: (mallets[i % mallets.length] ?? parts[after]).of
  }));
  return { bars, pipes: g.all('resonator').map(measure) };
}

export function bar(shop, b, [x,y,z], i, stock, corners, undercut = 0) {
  shop.add(b.of, [x,y,z], { size:shop.point([b.width,b.height,b.length]), undercut:undercut || undefined },
    { channel:i, move:[0,-.14,0] });
  shop.weigh(b.of,b.width*b.height*b.length*(1-.54*2/3*undercut));
  corners.push([x-b.width/2,y-b.height/2,z-b.length/2], [x+b.width/2,y+b.height/2,z+b.length/2]);
  const ratio = speed(b.of,stock.of) * (stock.length/b.length)**2 * (b.height/stock.height);
  return { ratio: +ratio.toFixed(12), decay: (material(stock.of).loss/material(b.of).loss)**.12 };
}

// A bar and its stopped tube share a voice. The caller places each pair
// and supplies the action, including its contribution to the collision box.
export function bank(shop, parts, fit, g, place, action, travel = () => []) {
  const bars = g.all('bar'), pipes = g.all('resonator');
  if (bars.length < 2 || pipes.length !== bars.length) throw Error('Pair each bar with one tube');
  const notes = bars.map((b,i) => ({ b,i, ...place(b,i,bars.length) }));
  const outlets = [], voices = [], resonators = [];
  groups(notes, 5, group => {
    const corners = [];
    for (const row of group) {
      const { b, i, at, mouth, floor } = row, stock = fit.data.bars[i];
      const pipe = pipes.find(p => parts[p.after] === b);
      if (!pipe) throw Error('Missing resonator ' + i);
      const { ratio, decay } = bar(shop,b,at,i,stock,corners);
      const tube = resonator(shop,pipe,mouth,fit.data.pipes[i],fit,i,floor,corners);
      const head = action(row,corners);
      const controls = { pos: hardness(head,stock.head), posZ: tube.posZ, damp: decay*tube.damp };
      voices.push({ note: fit.low+i, part: pipe.after, channel:i, ratio, controls });
      resonators.push(tube.length);
      outlets.push(at);
    }
    shop.bounds(group[0].b.of, corners, 0);
  });
  return fitted(fit.type,fit.model,{ bars: bars.map(b => b.length), resonators },outlets,voices,
    (note,force) => {
      const keys = keyFrame(notes.length,fit.low,note,force);
      const row = notes[Math.max(0,Math.min(notes.length-1,note-fit.low))];
      return keys.concat(travel(row,force));
    });
}
