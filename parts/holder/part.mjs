// The bench stays in the compiler's frame. Only Room takes the completed
// mechanism off its jig, so finger pivots, bow travel and fits stay local.
import { baseOf, material, cm, point } from '../../tools/instruments/core.mjs';

export const holders = ['auto','none','shoulder','lap','reed','across','flute','brass','legs','cymbal',
  'cradle','strap','peg','knees','knee','stand'];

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
function place(spec, boxes, contact) {
  const { type, grip, radius, candidates } = contact;
  const outline = contact.outline?.map(point);
  const tip = contact.tip ?? ({ shoulder:-6, lap:-12, reed:32, across:-24, knees:-90 })[type] ?? 0;
  const roll = (contact.roll ?? (type === 'lap' ? 90 : 0))*rad;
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
  if (roll && outline) {
    const body = boxes[0];
    const edge = outline.flatMap(([x,w]) => [-w,w].map(z => rotate([x,0,z])));
    for (const i of [0,1]) {
      const a = edge.map(p => p[i]);
      body.at[i] = (Math.max(...a)+Math.min(...a))/2;
      body.size[i] = Math.max(...a)-Math.min(...a)+.45;
    }
    body.span = body.size;
    body.tip = 0;
  }
  const { centre, low } = bounds(boxes);
  // Locate contact on the member, not the bounding box around the player.
  const mass = boxes.reduce((a,b) => a+b.grams,0);
  const balance = axes.map(i => boxes.reduce((a,b) => a+b.at[i]*b.grams,0)/mass);
  const [body] = boxes;
  let seat = contact.seat ? rotate(point(contact.seat)) :
    [body.at[0],body.at[1]-body.span[1]/2,body.at[2]];
  const width = cm(contact.width ?? .02);
  let collar;
  if (candidates?.length) {
    // Choose a low load-bearing station close to the centre of gravity.
    const score = ([x,y,z]) => y+.55*Math.hypot(x-balance[0],z-balance[2]);
    seat = candidates.map(p => rotate(point(p))).reduce((a,b) => score(a)<score(b) ? a : b);
  }
  if (radius) {
    const r = cm(radius), outer = r+.7;
    collar = { at:seat, radius:r, outer, c, s };
    const [x,y,z] = point(contact.seat);
    seat = rotate([x-Math.sign(s)*outer,y-1.5,z]);
    seat[1] += .35;
    if (contact.offset) seat = [collar.at[0],collar.at[1],collar.at[2]-cm(contact.offset)];
  }
  if (type === 'lap' && outline) {
    const distance = ([x,w]) => Math.abs(rotate([x,0,w])[0]-balance[0])-w*.6;
    const stations = outline.filter(p => p[1] >= body.size[1]*.33);
    if (stations.length) {
      const [x,w] = stations.reduce((a,b) => distance(a)<distance(b) ? a : b);
      seat = rotate([x,body.size[2]/2,w]);
    }
  }
  const height = cm(contact.height ?? .88)-(grip ? rotate(point(grip))[1] : seat[1]);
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
  return { pose, seat:shift(seat), balance:shift(balance), width, collar, contact };
}

function support(type, { seat, balance, width, collar, contact }, load) {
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
  if (type === 'legs') {
    for (let i=0;i<3;i++) {
      const a = (i*2/3+.5)*Math.PI, r = cm(contact.footprint)-.45;
      const u = x+r*Math.cos(a), v = z+r*Math.sin(a);
      add(pad,[u,0,v],{ rod:[1.32,2],axis:'y' });
      add(pad,[u,top-1.7,v],{ rod:[1.35,1.8],axis:'y' });
      post(u,v,top,.86);
    }
  } else {
    const offset = Math.hypot(balance[0]-x,balance[2]-z);
    const r = type === 'peg' ? Math.max(6,offset+2) : Math.max(14,offset+9,top*.115+Math.sqrt(load/1000)*1.7);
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
      if (contact.offset) {
        const arm = cm(contact.offset)-b+.2;
        add(of,[x,y,z-cm(contact.offset)],{ rod:[.75,arm],axis:'z' });
        const size = [1.5,1.5,arm];
        boxes.push({ of,at:[x,y,z-cm(contact.offset)+arm/2],size,span:size,grams:weight(of,Math.PI*.75**2*arm) });
      }
      const rings = [[a,-1.5],[b-.12,-1.5],[b,-1.38],[b,1.38],[b-.12,1.5],[a,1.5],[a,-1.5]];
      add(pad,[0,0,0],{ rings, mount:{ x,y,z,tip:Math.atan2(s,c) } });
      const size = [2*b,3,2*b], span = [2*b*Math.abs(c)+3*Math.abs(s),2*b*Math.abs(s)+3*Math.abs(c),2*b];
      boxes.push({ of:pad,at,size,span,tip:Math.atan2(s,c)/rad,grams:weight(pad,3*Math.PI*(b*b-a*a)) });
    } else if (type === 'stand' || type === 'cradle' || type === 'knee' || type === 'knees') {
      const w = cm(contact.span ?? .12);
      add(of,[x,h+.5,z],{ size:[w,1,d] });
      add(pad,[x,h+1.5,z],{ size:[w,1,d] });
      const size = [w,2,d];
      boxes.push({ of:pad,at:[x,h+1,z],size,span:size,
        grams:weight(of,w*d*.14)+weight(pad,w*d*.4) });
    } else if (type === 'cymbal' || type === 'peg') {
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

export function mounted(spec, boxes, contact) {
  const { type } = contact;
  const group = spec.group || 'wreckparts';
  boxes.at(-1).grams += spec.grams-boxes.reduce((a,b) => a+b.grams,0);
  const original = spec.mouth?.at || spec.outlets?.[0];
  const placement = place(spec,boxes,contact);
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
  const tray = ['stand','cradle','knee','knees'].includes(type);
  const strike = contact.strike != null ? cm(contact.strike) : tray ? -8 : type === 'lap' ? -6 : -3;
  const target = [x,z,y+strike].map(round);
  return { ...spec, grams, spl, stand, holder:{ type, shift, target }, masses:all.map(b => Math.max(.001,round(b.grams))),
    draw:[...spec.draw,...holder.draw] };
}
