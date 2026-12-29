/**
 * @handbook room-holder-selection
 * The compiler builds the playing mechanism in its own coordinates. The Room then positions the whole assembly. Finger pivots, bow travel and the fitted dimensions stay local to the instrument.
 *
 * Omit the holder directive to use the family default. After `fit` or `use`, write `holder none` to keep the original support or `holder auto` to restore automatic placement after inheriting an override.
 *
 * | Instrument | Automatic support |
 * | --- | --- |
 * | Bowed string or guitar | `shoulder` for strings, `lap` for guitars |
 * | Woodwind | `across` for a folded tube, otherwise `flute` for a jet or `reed` for a reed |
 * | Coiled horn | `brass` |
 * | Drum or cymbal | `legs` under a shell, `cymbal` under a disc. Kicks keep their own support. |
 * | Keys and bars | The instrument’s own supports |
 *
 * Choose `cradle` for a padded post without extra tilt.
 * @endhandbook
 */

import { baseOf, material, cm } from '../../tools/instruments/core.mjs';

export const holders = ['auto','none','shoulder','lap','reed','across','flute','brass','legs','cymbal','cradle'];
const headHeight = 70; // cm, also the default external beater's target
export function prepare(fit, g, shop) {
  const { family, name } = fit;
  if (family === 'hand') {
    if (fit.holder !== 'none') shop.target = headHeight/100;
    return;
  }
  const automatic = {
    woodwind: g.all('tube')[0]?.fold ? 'across' : g.all('jet').length ? 'flute' : 'reed',
    brass: 'brass', guitar: 'lap', string: 'shoulder',
    drum: /kick/i.test(name) ? 'none' : g.all('cymbal').length ? 'cymbal' : 'legs'
  };
  const type = !fit.holder || fit.holder === 'auto' ? automatic[family] : fit.holder;
  if (!type || type === 'none') return;
  // Omit bench fixtures, retaining the iron finger rail and string anchors.
  const { plank } = shop;
  if (family === 'brass') {
    shop.post = () => {};
    shop.plank = (of,...args) => { if (of !== 'walnut') plank(of,...args); };
  }
  if (family === 'woodwind' || family === 'drum') shop.plank = () => {};
  return type;
}

const round = v => +v.toFixed(5);
const axes = [0,1,2];
const rad = Math.PI/180;
function bounds(boxes) {
  const edge = sign => axes.map(i => Math.max(...boxes.map(b => sign*b.at[i]+b.span[i]/2)));
  const hi = edge(1), lo = edge(-1);
  return { hi, low: -lo[1], span: hi.map((v,i) => v+lo[i]),
    centre: hi.map((v,i) => (v-lo[i])/2),
    extent: [2*Math.max(hi[0],lo[0]),2*Math.max(hi[2],lo[2]),hi[1]].map(Math.ceil) };
}

// Only roll a soundboard by a quarter turn. That swaps its box axes
// exactly and leaves just one angle for Room's tipped-box solid.
function place(spec, boxes, type, g) {
  const [bore] = g.all('tube'), [shell] = g.all('shell'), [disc] = g.all('cymbal');
  const across = spec.draw.some(q => q.mount);
  const tip = ({ shoulder:-6, lap:-12, reed:32, across:-24, flute:across ? 0 : 90 })[type] || 0;
  const roll = type === 'lap' ? Math.PI/2 : 0;
  const c = Math.cos(tip*rad), s = Math.sin(tip*rad);
  const rotate = ([x,y,z]) => {
    if (roll) [y,z] = [-z,y];
    return [c*x-s*y,s*x+c*y,z];
  };
  for (const b of boxes) {
    b.at = rotate(b.at);
    if (roll) b.size = [b.size[0],b.size[2],b.size[1]];
    const [w,h,d] = b.size;
    b.span = [Math.abs(c*w)+Math.abs(s*h),Math.abs(s*w)+Math.abs(c*h),d];
    b.tip = tip;
  }
  // The upper and lower bouts taper to points. Project their stations
  // instead of reserving the empty corners of a tilted rectangle.
  const top = spec.draw.find(q => q.arch);
  if (roll && top && g.all('rib').length) {
    const body = boxes[0];
    const edge = top.arch.flatMap(([x,w]) => [-w,w].map(z => rotate([x+top.at[0],0,z])));
    for (const i of [0,1]) {
      const a = edge.map(p => p[i]);
      body.at[i] = (Math.max(...a)+Math.min(...a))/2;
      body.size[i] = Math.max(...a)-Math.min(...a)+.45;
    }
    body.span = body.size;
    body.tip = 0;
  }
  const { centre, hi, low } = bounds(boxes);
  const outlet = (spec.outlets?.[0] || spec.mouth?.at);
  const out = outlet ? rotate(outlet) : centre;
  // Locate contact on the member, not the bounding box around the player.
  const mass = boxes.reduce((a,b) => a+b.grams,0);
  const balance = axes.map(i => boxes.reduce((a,b) => a+b.at[i]*b.grams,0)/mass);
  const [body] = boxes;
  let seat = [balance[0],low,balance[2]], height = 88-centre[1], width = 2, collar;
  // On a steeply inclined joint the bottom is on the *side* of the
  // tube. Wrap it in rubber and stop the column at the lower rim.
  function clamp(at, radius) {
    const outer = radius+.7;
    collar = { at:rotate(at), radius, outer, c, s };
    seat = rotate([at[0]-Math.sign(s)*outer,at[1]-1.5,at[2]]);
    seat[1] += .35;
  }
  if (spec.path) {
    height = 146-spec.path[0][1];
    // Find a low point on an actual tube, allowing for the tube radius.
    const tubes = spec.draw.filter(q => q.line && !q.motion);
    const candidates = tubes.flatMap(q => q.line.map(([x,y,z]) => [x,y-q.radius+.06,z]));
    // Vertical valve casings can extend below the air path.
    for (const q of spec.draw) if (q.axis === 'y' && q.rod && !q.motion && q.rod[1] > 2)
      candidates.push(q.at);
    const score = ([x,y,z]) => y+.55*Math.hypot(x-balance[0],z-balance[2]);
    if (candidates.length) seat = candidates.sort((a,b) => score(a)-score(b))[0];
  } else if (spec.family === 'woodwind') {
    height = 146-hi[1];
    const tube = spec.draw.find(q => q.rings);
    if (bore.fold) {
      const reed = spec.draw.find(q => q.motion && q.size);
      height = 146-rotate(reed.at)[1];
      const y = cm(bore.fold*.36+g.all('frame')[0].height);
      const r = cm(bore.wall+bore.outlet/2-(bore.outlet-bore.bore)*.64*bore.fold/(2*bore.length));
      clamp([cm(bore.bend),y,0],r);
    } else {
      const f = .49, length = cm(bore.length);
      const t = (bore.length*f-(bore.bell || 0))/(bore.length-(bore.bell || 0));
      const r = cm(bore.wall + ((bore.outlet ?? bore.bore)*(1-t)+bore.bore*t)/2);
      const p = across ? [tube.mount.x-length*f,tube.mount.y,0] : [0,tube.at[1]+length*f,0];
      seat = rotate(p);
      seat[1] -= r;
      if (type === 'flute') height = 146-seat[1]-r;
      if (!across && type !== 'flute') clamp(p,r);
      width = r*2;
    }
  } else if (spec.family === 'string' || spec.family === 'guitar') {
    const back = spec.draw.find(q => q.arch && q.side < 0);
    const x = top.at[0];
    if (roll) {
      const distance = ([u,w]) => Math.abs(rotate([x+u,0,w])[0]-balance[0])-w*.6;
      const stations = top.arch.filter(p => p[1] >= body.size[1]*.33);
      const [u,w] = g.all('rib').length && stations.length ?
        stations.reduce((a,b) => distance(a)<distance(b) ? a : b) : [0,body.size[1]/2];
      seat = rotate([x+u,body.size[2]/2,w]);
      width = body.size[2];
      height = 76-rotate([x,0,0])[1];
    } else {
      seat = rotate([x,back ? back.at[1]-Math.max(...back.arch.map(p => p[2])) : 0,0]);
      width = body.size[2]*.35;
      height = 135-seat[1];
    }
  } else if (shell || disc) {
    height = (disc ? 104 : headHeight)-out[1];
    seat = [out[0],out[1]+cm(disc?.rise ?? -shell.height),out[2]];
  }
  const delta = [-centre[0],Math.max(height,12-low),-centre[2]];
  const shift = p => p.map((v,i) => round(v+delta[i]));
  for (const b of boxes) b.at = shift(b.at);
  const [x,y,z] = delta;
  const pose = { x,y,z, tip: tip*rad,roll };
  const map = p => shift(rotate(p));
  if (spec.outlets) spec.outlets = spec.outlets.map(map);
  if (spec.mouth) spec.mouth = { ...spec.mouth, at: map(spec.mouth.at), way: rotate(spec.mouth.way) };
  if (spec.path) spec.worldPath = spec.path.map(p => [...map(p),p[3]]);
  if (collar) collar.at = shift(collar.at);
  return { pose, seat:shift(seat), balance:shift(balance), width, shell, disc, collar };
}

function support(type, { seat, balance, width, shell, disc, collar }, load) {
  const { of, pad, wall, shaft } = baseOf('holder');
  const boxes = [], draw = [];
  const add = (of,at,shape) => draw.push({ of,at:at.map(round),...shape,holder:true,piece:boxes.length });
  const weight = (of,volume) => material(of).density*volume/1000;
  function cylinder(of,x,y,z,r,h,thickness=r) {
    const size = [2*r,h,2*r];
    boxes.push({ of,at:[x,y+h/2,z],size,span:size,r,
      grams:weight(of, Math.PI*thickness*(2*r-thickness)*h) });
  }
  function post(x,z,h,r) {
    const sleeve = h*.48;
    add(of,[x,0,z],{ rod:[r,sleeve],axis:'y' });
    add(of,[x,sleeve,z],{ rod:[r*.8,h-sleeve],axis:'y' });
    add(pad,[x,sleeve-1,z],{ rod:[r*1.24,2],axis:'y' });
    cylinder(of,x,0,z,r,h,cm(wall));
  }
  const [x,top,z] = seat;
  if (type === 'legs' && shell) {
    for (let i=0;i<3;i++) {
      const a = (i*2/3+.5)*Math.PI, r = cm(shell.radius)-.45;
      const u = x+r*Math.cos(a), v = z+r*Math.sin(a);
      add(pad,[u,0,v],{ rod:[1.32,2],axis:'y' });
      add(pad,[u,top-1.7,v],{ rod:[1.35,1.8],axis:'y' });
      post(u,v,top,.86);
    }
  } else {
    const offset = Math.hypot(balance[0]-x,balance[2]-z);
    const r = Math.max(14,offset+9,top*.115+Math.sqrt(load/1000)*1.7);
    const h = collar ? top : top-1.94;
    // Spun steel foot, rolled edge and central boss. Volume of the sheet
    // is independent of the larger contact envelope.
    add(of,[x,0,z],{ rings:[[.01,0],[r,0],[r,.6],[r-.7,.9],[3,1.45],[1.55,2.4],[.01,2.4]],axis:'y' });
    cylinder(of,x,0,z,r,1.45);
    boxes[0].grams = weight(of,Math.PI*r*r*.16+38);
    post(x,z,h,cm(shaft));
    const d = Math.max(2.6,width+1.1);
    if (collar) {
      const { at, radius:a, outer:b, c, s } = collar;
      const [x,y,z] = at;
      const rings = [[a,-1.5],[b-.12,-1.5],[b,-1.38],[b,1.38],[b-.12,1.5],[a,1.5],[a,-1.5]];
      add(pad,[0,0,0],{ rings, mount:{ x,y,z,tip:Math.atan2(s,c) } });
      const size = [2*b,3,2*b], span = [2*b*Math.abs(c)+3*Math.abs(s),2*b*Math.abs(s)+3*Math.abs(c),2*b];
      boxes.push({ of:pad,at,size,span,tip:Math.atan2(s,c)/rad,grams:weight(pad,3*Math.PI*(b*b-a*a)) });
    } else if (disc && type === 'cymbal') {
      add(pad,[x,h,z],{ rod:[1.8,2.1],axis:'y' });
      cylinder(pad,x,h,z,1.8,2.1);
    } else {
      add(of,[x,h+.48,z],{ size:[2.6,.96,d+1.2] });
      add(pad,[x,h+1.46,z],{ size:[2.6,1,d] });
      for (const side of [-1,1]) add(pad,[x,h+1.96,z+side*d/2],{ rod:[.61,2.4],axis:'y' });
      const size = [2.6,4.36,d+1.22];
      boxes.push({ of:pad,at:[x,h+2.18,z],size,span:size,
        grams:weight(of,2.6*.96*(d+1.2))+weight(pad,2.6*d+6) });
    }
  }
  return { boxes,draw };
}

function solid({ of, at:[x,y,z], size:[w,h,d], span, tip, r }) {
  const low = y-span[1]/2;
  const shape = r ? 'cylinder '+[x,z,low,r,h].map(round).join(' ') :
    'box '+[x,z,low,w,d,h].map(round).join(' ')+(tip ? ' tip '+tip : '');
  return 'solid '+shape+' of '+of;
}

export function mounted(spec, boxes, type, g) {
  const group = spec.group || 'wreckparts';
  boxes.at(-1).grams += spec.grams-boxes.reduce((a,b) => a+b.grams,0);
  const original = spec.mouth?.at || spec.outlets?.[0];
  const placement = place(spec,boxes,type,g);
  const holder = support(type,placement,spec.grams);
  const all = [...boxes,...holder.boxes];
  const { extent } = bounds(all), { centre, span } = bounds(boxes);
  const grams = all.reduce((a,b) => a+b.grams,0);
  // The first instrument member remains the sounding body after release.
  const spl = ['stands '+extent.join(' '),'weighs '+Math.round(grams),
    solid(boxes[0]),'body '+group+' breaks x',...boxes.slice(1).map(b => solid(b)+' piece '+group),
    'body holder breaks x',...holder.boxes.map(b => solid(b)+' piece holder')].join('\n');
  const stand = { type, pose:placement.pose, centre:centre.map(round), span:span.map(round) };
  const outlet = spec.mouth?.at || spec.outlets?.[0];
  const shift = outlet ? [0,2,1].map(i => round(outlet[i]-original[i])) : [0,0,0];
  const [x,y,z] = placement.seat;
  // Aim for the upper half of a shell, or just below the pad. Leave
  // extra clearance under a lap instrument's broad soundboard.
  const strike = placement.shell ? cm(placement.shell.height)/2+4 : type === 'lap' ? -6 : -3;
  const target = [x,z,y+strike].map(round);
  return { ...spec, grams, spl, stand, holder:{ type, shift, target }, masses:all.map(b => Math.max(.001,round(b.grams))),
    draw:[...spec.draw,...holder.draw] };
}
