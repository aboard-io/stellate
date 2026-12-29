import { carve } from '../bowedneck/shop.mjs';
import { fitted } from '../../tools/instruments/core.mjs';
import { soundboard, measures } from '../plate/part.mjs';
import { anchor, coupling, measure, span } from '../bridge/part.mjs';
import { courses, course, measure as gauge, stringFrame } from '../string/part.mjs';
import { trim } from '../soundhole/part.mjs';
import { volute } from '../scroll/part.mjs';
import { tuners, frets } from '../headstock/part.mjs';

export function reference(g, parts) {
  const [player] = [...g.all('pick'), ...g.all('bow')], strings = courses(g);
  return { player: player.of, at: player.at, bridge: measure(parts[strings[0].over]),
    plates: g.all('plate').map(measures), strings: strings.map(p => gauge(p,parts)) };
}

export function mount(parts, fit, g, shop) {
  const plates = g.all('plate'), [rib] = g.all('rib'), [hole] = g.all('soundhole');
  const belly = rib ? parts[rib.after] : plates[0];
  if (!belly || plates.length !== (rib ? 2 : 1)) throw Error('Join a solid plate or two plates and a rib');
  const length = belly.length;
  const anchors = g.all('anchor');
  // Centre the whole instrument, including the head, on its Room origin.
  const ends = [...g.all('scroll'), ...g.all('headstock')];
  const left = Math.min(...anchors.map(p => p.x-p.width/2),
    ...ends.map(p => parts[p.after].x-p.length));
  const dx = -(length/2 + left)/2;
  const strings = courses(g), [first] = strings;
  const bridge = parts[first.over], ref = fit.data;
  if (strings.length > ref.strings.length || plates.length > ref.plates.length)
    throw Error('Supply a reference for every string and plate');
  const { body, rim, surface } = soundboard(shop, plates, ref.plates, rib, belly, hole, dx);
  const lap = (fit.holder && fit.holder !== 'auto' ? fit.holder : fit.family === 'guitar' ? 'lap' : 'shoulder') === 'lap';
  const depth = rim + belly.rise;
  shop.hold(lap ? 'lap' : 'shoulder', {
    grip:[dx,0,0], height:lap ? .76 : 1.35, tip:lap && !rib ? 0 : undefined, width:lap ? depth : belly.width*.35,
    seat:lap ? [dx,rim/2,belly.width/2] : [dx,0,0],
    outline:rib ? shop.draw.find(q => q.arch).arch.map(([x,w]) => [x/100+dx,w/100]) : undefined
  });
  for (const p of anchors) {
    if (!lap && [parts.neck,parts.board,parts.tail].includes(p)) {
      const {x,y,width:w,height:h,depth:d,of}=p;
      const tail = p===parts.tail;
      const widths = tail ? [d,d*.8,d*.45,d*.29] : [d*.75,d*.85,d];
      carve(shop,of,[dx+x-w/2,y],[dx+x+w/2,y],h,widths);
      shop.box(of,[dx+x,y,0],[w,h,d]);
    } else {
      anchor(shop,p,dx,p.seat ? surface : null);
      if (p === parts.tail && p.seat === 0) {
        const x = dx+p.x+p.width/2;
        for (const side of [-1,1]) {
          const cord = [[x,p.y,side*.012],[dx+length/2,rim+.004,side*.008],[dx+length/2,rim/2,0]];
          shop.add('gut',[0,0,0],{line:cord.map(shop.point),radius:.16});
          shop.weigh('gut',Math.PI*.0016**2*(rim/2+.06));
          shop.bounds('gut',cord,.0016);
        }
      }
    }
  }
  if (!lap) {
    shop.shaft('spruce',[dx+bridge.x+.006,.002,.012],.003,surface(bridge.x)-.003);
    shop.box('spruce',[dx+bridge.x+.006,surface(bridge.x)/2,.012],[.006,surface(bridge.x),.006]);
  }
  const voices = strings.map((p,i) => course(shop,p,parts,dx,i,strings.length,ref.strings[i],lap));
  const scale = span(first,parts);
  trim(shop, hole, belly, rim, dx);
  for (const end of ends) {
    const nut = parts[end.after];
    if (end.type === 'scroll') volute(shop,end,nut,dx);
    else { tuners(shop,end,nut,dx); frets(shop,nut,dx,scale); }
  }
  return { channel: strings.length, dx, bridge, span: scale, response: body * coupling(bridge,ref.bridge),
    join(controls) {
      for (const v of voices) v.controls = controls;
      return fitted(fit.type, fit.model, { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
        [[dx,rim,0]], voices, (note,force) => stringFrame(voices,note,force));
    } };
}
