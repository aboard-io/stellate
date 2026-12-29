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

import { baseOf, material, cm, point } from '../../tools/instruments/core.mjs';

export const holders = ['auto','none','endpin','shoulder','lap','reed','across','flute','brass','legs','cymbal',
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

// A lap roll swaps the axes. For a leaning endpin take the envelope
// in the vertical plane before applying the tipped-box transform.
function place(spec, boxes, contact) {
  const { type, grip, radius, candidates } = contact;
  const outline = contact.outline?.map(point);
  const tip = contact.tip ?? ({ shoulder:-6, lap:-12, reed:32, across:-24, knees:-90 })[type] ?? 0;
  const roll = (contact.roll ?? (type === 'lap' ? 90 : 0))*rad;
  const c = Math.cos(tip*rad), s = Math.sin(tip*rad);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const rotate = ([x,y,z]) => {
    if (roll) [y,z] = [cr*y-sr*z,sr*y+cr*z];
    return [c*x-s*y,s*x+c*y,z];
  };
  for (const b of boxes) {
    b.at = rotate(b.at);
    if (roll) {
      const [w,h,d] = b.size;
      b.size = [w,Math.abs(cr*h)+Math.abs(sr*d),Math.abs(sr*h)+Math.abs(cr*d)];
    }
    const [w,h,d] = b.size;
    b.span = [Math.abs(c*w)+Math.abs(s*h),Math.abs(s*w)+Math.abs(c*h),d];
    b.tip = tip;
  }
  if (type === 'endpin') {
    // A wire bends over the bridge. Rotating the whole box would
    // project its highest point out beyond the tailpiece.
    for (const q of spec.draw) {
      if (!q.mount) continue;
      const body = boxes[q.piece+1];
      let points, pad;
      if (q.line && q.motion?.move) {
        points = q.line.map(([x,y,z])=>rotate([-z,q.mount.y-x,q.mount.z+y]));
        pad = q.radius+.06;
      } else if (q.arch && q.side===-1 && q.mount.tip===-Math.PI/2) {
        // The arched back is deepest in the middle, away from the neck.
        points = q.arch.flatMap(([x,,rise])=>[0,rise].map(d=>
          rotate([0,q.mount.y-x,q.mount.z+q.at[1]-d])));
        pad = .05;
      } else continue;
      for (const i of [1,2]) {
        const a = points.map(p=>p[i]), lo = Math.min(...a), hi = Math.max(...a);
        body.at[i] = (lo+hi)/2;
        body.size[i] = body.span[i] = hi-lo+2*pad;
      }
    }
  }
  // The upper and lower bouts taper to points. Project their stations
  // instead of reserving the empty corners of a tilted rectangle.
  if (type === 'lap') {
    // Include the cutaway, strap buttons and controls in the rotated bounds.
    for (const [i,body] of boxes.entries()) {
      const items = spec.draw.filter(q=>q.piece===i-1);
      const head = items.length>5 && items.every(q=>!q.motion && (q.rod || q.size));
      const carved = items.some(q=>q.outline);
      if (!carved && !head && !(!outline && i<2 && spec.draw[0].depth)) continue;
      const points = [];
      for (const q of items) {
        const [x,y,z] = q.at;
        const r = q.radius || q.rod?.[0] || 0;
        if (q.outline) for (const [u,v] of q.outline)
          for (const h of [0,q.thickness]) points.push([rotate([x+u,y+h,z+v]),0]);
        if (q.line) for (const p of q.line)
          points.push([rotate(carved ? p.map((v,i)=>v+q.at[i]) : p),r]);
        if (q.size) for (const a of [-1,1]) for (const b of [-1,1])
          points.push([rotate([x+a*q.size[0]/2,y,z+b*q.size[2]/2]),0]);
        if (q.rod) {
          points.push([rotate(q.at),r]);
          if (q.axis==='y') points.push([rotate([x,y+q.rod[1],z]),0]);
          if (q.axis==='x') points.push([rotate([x+q.rod[1],y,z]),0]);
          if (q.axis==='z') points.push([rotate([x,y,z+q.rod[1]]),r]);
        }
      }
      if (!points.length) continue;
      for (const axis of carved ? axes : [0,1]) {
        const lo = Math.min(...points.map(([p,r])=>p[axis]-r));
        const hi = Math.max(...points.map(([p,r])=>p[axis]+r));
        body.at[axis] = (hi+lo)/2;
        body.size[axis] = hi-lo;
      }
      body.span = body.size;
      body.tip = 0;
    }
  }
  if (type === 'lap' && outline && !spec.draw.some(q=>q.outline)) {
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
  // Rear thumb and strap buttons approach from behind the keywork.
  let arm, jaws;
  if (radius) {
    arm = cm(contact.offset || .065)-cm(radius)-.035;
    seat[2] -= cm(radius)+arm+.035;
  }
  if (candidates?.length) {
    const score = ([x,y,z]) => y+.04*Math.hypot(x-balance[0],z-balance[2]);
    seat = candidates.map(p => rotate(point(p))).reduce((a,b) => score(a)<score(b) ? a : b);
  }
  const rib = spec.draw.find(q => q.depth && q.line && q.piece === -1);
  if (rib && ['shoulder','knees','lap'].includes(type)) {
    const dx = rib.mount?.x || 0;
    const stations = rib.line.map(([x,y,z]) => [x+dx,y,Math.abs(z)]);
    if (type === 'lap') {
      // The low tangent after rotation can be several cm off the waist.
      seat = stations.map(rotate).reduce((a,b) => a[1]<b[1] ? a : b);
      seat[1] -= rib.radius;
    } else {
      const lower = stations.slice(Math.floor(stations.length/2));
      const [x,y,z] = lower.reduce((a,b) => a[2]>b[2] ? a : b);
      seat = rotate([x,y,0]);
      jaws = z+rib.radius;
      contact.reach = (type === 'knees' ? stations.at(-1)[0]-x+3 : rib.depth/2+4)/100;
      seat[1] -= type === 'knees' ? stations.at(-1)[0]-x+3 : rib.depth/2+4;
    }
  }
  const height = cm(contact.height ?? .88)-(grip ? rotate(point(grip))[1] : seat[1]);
  const delta = [-centre[0],type === 'endpin' ? height : Math.max(height,12-low),-centre[2]];
  const shift = p => p.map((v,i) => round(v+delta[i]));
  for (const b of boxes) b.at = shift(b.at);
  const [x,y,z] = delta;
  const pose = { x,y,z, tip: tip*rad,roll };
  const map = p => shift(rotate(p));
  if (spec.outlets) spec.outlets = spec.outlets.map(map);
  if (spec.mouth) spec.mouth = { ...spec.mouth, at: map(spec.mouth.at), way: rotate(spec.mouth.way) };
  if (spec.path) spec.worldPath = spec.path.map(p => [...map(p),p[3]]);

  return { pose, seat:shift(seat), balance:shift(balance), width, arm, jaws, contact };
}

function support(type, { seat, balance, width, arm, jaws, contact }, load) {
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
  if (type === 'endpin') {
    // Paired skids with a crossbar under the pin and a braced rear
    // upright. The padded crosspiece bears on the crown of the back.
    const depth = cm(contact.seat[1])*Math.sin(contact.roll*rad) +
      cm(contact.seat[2])*Math.cos(contact.roll*rad);
    const toe = z-depth, rear = z-3, mid = toe-9;
    function rail(at,size,metal=of) {
      add(metal,at,{size});
      const [w,h,d]=size;
      const volume = metal===pad ? w*h*d : w*h*d-(w-.24)*(h-.24)*(d-.24);
      boxes.push({of:metal,at,size,span:size,grams:weight(metal,volume)});
    }
    for (const side of [-1,1]) rail([x+side*14,1.25,mid],[2.5,2.5,36]);
    for (const v of [toe,rear]) rail([x,1.25,v],[25.5,2.5,3]);
    rail([x,3.05,toe],[5,1.1,3],pad);
    rail([x,(top+2.5)/2,rear],[2.6,top-2.5,2.6]);
    for (const side of [-1,1]) {
      const a=[x+side*12,2.5,rear], b=[x,top*.72,rear];
      add(of,[0,0,0],{line:[a,b],radius:.78});
      const size=[13.56,b[1]-a[1]+1.56,1.56];
      boxes.push({of,at:a.map((u,i)=>(u+b[i])/2),size,span:size,
        grams:weight(of,Math.PI*(.78**2-.66**2)*Math.hypot(12,b[1]-a[1]))});
    }
    rail([x,top+1,rear],[15,2,2.6]);
    rail([x,top+1,z-.995],[15,2,1.41],pad);
  } else if (type === 'legs') {
    for (let i=0;i<3;i++) {
      const a = (i*2/3+.5)*Math.PI, r = cm(contact.footprint)+1.65;
      const u = x+r*Math.cos(a), v = z+r*Math.sin(a);
      add(pad,[u,0,v],{ rod:[1.32,2],axis:'y' });
      // Basket ends bear under the hoop. The upright stays outside the lugs.
      const reach = 1.9;
      add(pad,[u,top-1,v],{ rod:[1.05,2],axis:'y' });
      add(pad,[u-reach*Math.cos(a)/2,top-.5,v-reach*Math.sin(a)/2],
        { size:[Math.abs(reach*Math.cos(a))+1,1,Math.abs(reach*Math.sin(a))+1] });
      post(u,v,top,.86);
      const leg = boxes.at(-1);
      leg.at[0] -= .55*Math.cos(a);
      leg.at[2] -= .55*Math.sin(a);
      leg.at[1] += .5;
      leg.size[1] += 1;
      leg.r = 1.95;
      leg.span[0] = leg.span[2] = 2*leg.r;
    }
  } else {
    const offset = Math.hypot(balance[0]-x,balance[2]-z);
    const crank = type === 'lap' || offset+9 > 20;
    const [u,,v] = crank ? balance : seat;
    const r = Math.min(load > 15000 ? 23 : 20, Math.max(14, crank ? 0 : offset+9,
      top*.115+Math.sqrt(load/1000)*1.7, type === 'peg' ? 18 : 0, load > 9000 ? 23 : 0));
    const h = arm ? top : top-2;
    // Spun steel foot, rolled edge and central boss. Volume of the sheet
    // is independent of the larger contact envelope.
    add(of,[u,0,v],{ rings:[[.01,0],[r,0],[r,.6],[r-.7,.9],[3,1.45],[1.55,2.4],[.01,2.4]],axis:'y' });
    cylinder(of,u,0,v,r,1.45);
    boxes[0].grams = weight(of,Math.PI*r*r*.16+38);
    if (crank && offset>.01) {
      // Bend below the load. A short horizontal boom joins the lower
      // column over the foot to the bearing under the instrument.
      const bend = Math.min(h*.48,24), radius = cm(shaft);
      post(u,v,bend,radius);
      const size = [Math.abs(x-u)+2*radius,2*radius,Math.abs(z-v)+2*radius];
      add(of,[0,0,0],{rod:[radius,offset],axis:'x',
        mount:{x:u,y:bend,z:v,turn:Math.atan2(z-v,x-u)}});
      boxes.push({of,at:[(x+u)/2,bend,(z+v)/2],size,span:size,
        grams:weight(of,Math.PI*cm(wall)*(2*radius-cm(wall))*offset)});
      add(of,[x,bend,z],{rod:[radius,h-bend],axis:'y'});
      cylinder(of,x,bend,z,radius,h-bend,cm(wall));
    } else post(x,z,h,cm(shaft));
    const d = Math.max(2.6,width+1.22);
    if (arm) {
      add(of,[x,top,z],{ rod:[.46,arm-.5],axis:'z' });
      add(pad,[x,top,z+arm-.5],{ rod:[.55,.5],axis:'z' });
      const size = [1.1,1.1,arm];
      boxes.push({ of,at:[x,top,z+arm/2],size,span:size,grams:weight(of,Math.PI*.46**2*(arm-.5))+weight(pad,.475) });
    } else if (jaws) {
      const rise = type === 'knees' ? cm(contact.reach) : cm(contact.reach || .056);
      const span = jaws*2+2.4;
      add(of,[x,h+.5,z],{ size:[1.6,1,span] });
      for (const side of [-1,1]) {
        const v = z+side*(jaws+.6);
        add(of,[x,h+1,v],{ rod:[.5,rise],axis:'y' });
        add(pad,[x,h+rise+1,v],{ rod:[.6,2],axis:'y' });
      }
      const size = [1.6,rise+3,span];
      boxes.push({of,at:[x,h+size[1]/2,z],size,span:size,
        grams:weight(of,span*1.6+Math.PI*.5*rise)+weight(pad,Math.PI*.36*4)});
    } else if (type === 'stand' || type === 'cradle' || type === 'knee' || type === 'across') {
      const w = cm(contact.span ?? .12), d = width;
      add(of,[x,h+.5,z],{ size:[w,1,d] });
      add(pad,[x,h+1.5,z],{ size:[w,1,d] });
      const size = [w,2,d];
      boxes.push({ of:pad,at:[x,h+1,z],size,span:size,
        grams:weight(of,w*d*.14)+weight(pad,w*d*.4) });
    } else if (type === 'cymbal' || type === 'peg') {
      const cushion = type === 'cymbal' ? 'redFelt' : pad;
      add(cushion,[x,h,z],{ rod:[1.6,2],axis:'y' });
      cylinder(cushion,x,h,z,1.6,2);
    } else {
      add(of,[x,h+.5,z],{ size:[2.6,1,d+1.2] });
      add(pad,[x,h+1.5,z],{ size:[2.6,1,d] });
      if (type !== 'lap' && type !== 'brass')
        for (const side of [-1,1]) add(pad,[x,h+2,z+side*d/2],{ rod:[.61,2.4],axis:'y' });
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
  if (type === 'stand') {
    contact.span = Math.max(contact.span || 0,boxes[0].size[0]/100);
    contact.width = Math.max(contact.width || 0,boxes[0].size[2]/100);
  }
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
