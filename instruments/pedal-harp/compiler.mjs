import { fitted, groups, material, speed } from '../../tools/instruments/core.mjs';
import { measures } from '../../parts/plate/part.mjs';
import { wire, stringFrame } from '../../parts/string/part.mjs';
import { response } from '../../parts/bowedneck/strings.mjs';

// The soundboard rises along the hypotenuse. Its rail and the neck
// profile share an abscissa at each tuning pin.
function layout(p) {
  const { table,neck,column,foot } = p;
  const rise = Math.sqrt(table.length**2-neck.length**2);
  const bottom = foot.height, x0 = -neck.length*.41;
  const x = t => x0+t*neck.length, board = t => bottom+t*rise;
  const pin = t => (column.height-.178)*(1-t)+(board(1)+.055)*t-.098*Math.sin(2*Math.PI*t);
  return { x,board,pin,rise, axis:x0-.103 };
}

function courses(p,g) {
  const {x,board,pin} = layout(p), strings = g.all('string');
  return strings.map((q,i)=>{
    const t = .014+.976*i/(strings.length-1);
    const note = 24+12*Math.floor(i/7)+[0,2,4,5,7,9,11][i%7];
    return { q, note, u:x(t), lo:board(t)+.028, hi:pin(t), length:pin(t)-(board(t)+.028) };
  });
}

export function reference(g,p) {
  return { player:p.player.of, at:p.player.at, plates:g.all('plate').map(measures),
    strings:courses(p,g).map(({ q,length })=>({ of:q.of,diameter:q.diameter,length })) };
}

function frame(s,p,g) {
  const { foot:f,column:c,table,shell,neck } = p;
  const { axis,x,board,pin,rise } = layout(p);
  const center = axis+f.width/2-.11;
  const { add,box,cm,point,rod,weigh,shaft,block } = s;
  // Hollow pedal box on four shoes.
  for (const side of [-1,1]) for (const end of [-1,1])
    block('ebony',[center+side*f.width*.39,.019,end*.18],[.092,.038,.084]);
  add(f.of,[center,(f.height+.03)/2,0],{size:point([f.width,f.height-.03,f.depth])});
  weigh(f.of,2*f.wall*(f.width*f.depth+f.height*(f.width+f.depth)));
  box(f.of,[center,f.height/2,0],[f.width,f.height,f.depth]);
  const pedals = g.all('key');
  for (const [i,k] of pedals.entries()) {
    const side = i<3 ? -1 : 1, z = side*(.045+(i%4)*.063);
    const a = center+f.width/2;
    block(k.of,[a+k.length*.4,.076,z],[k.length,k.height,k.width]);
    block('rubber',[a+k.length*.8,.083,z],[.048,.012,k.width+.004]);
    box(k.of,[a+k.length*.4,.08,z],[k.length+.02,.022,k.width+.005]);
  }
  // Capital bears against the underside of the neck at its first pin.
  const r = c.width/2, crown = pin(0)+.034-neck.height/2, h = crown-f.height;
  s.lathe(c.of,[axis,f.height,-.065],[[.001,0],[1.5*r,0],[1.5*r,.052],[r,.136],
    [.86*r,h-.23],[1.35*r,h-.17],[1.5*r,h-.1],[1.15*r,h-.055],[.65*r,h-.018],[.56*r,h],[.001,h]],null,null,'y');
  weigh(c.of,Math.PI*(r*r-(r-c.wall)**2)*h);
  for (const y of [f.height+.035,f.height+.109,crown-.22,crown-.145,crown-.092]) {
    rod('brass',[axis,y,-.065],1.53*r,.013);
    weigh('brass',2*Math.PI*1.53*r*.013*.002);
  }
  box(c.of,[axis,f.height+h/2,-.065],[3.1*r,h,3.1*r]);
  const mount = { x:cm(x(0)), y:cm(board(0)), tip:Math.atan2(rise,neck.length) };
  for (const q of [table,shell]) {
    const top = q===table;
    const arch = Array.from({length:17},(_,i)=>{
      const t = i/16;
      // Bevel the heel back to the pedal box lid without moving any
      // string anchor. Limit the normal depth by the available rise.
      const depth = q.rise*(1-.68*t);
      return point([t*q.length,q.width/2*(1-.77*t**1.45),
        top ? depth : Math.min(depth,t*q.length*rise/neck.length)]);
    });
    add(q.of,[0,0,0],{arch,side:top?1:-1});
    s.draw.at(-1).mount = mount;
    weigh(q.of,q.length*q.width*.69*q.wall*(top ? 1 : 1.48));
    if (!top) for (const t of [1]) {
      const arch = Array.from({length:13},(_,i)=>{
        const a = i/12;
        return point([-q.rise*(1-.68*t)*(1-a),q.width/2*(1-.77*t)*Math.sqrt(a+.0001),.001]);
      });
      add(q.of,[0,0,0],{arch,side:t ? -1 : 1});
      s.draw.at(-1).mount = { x:cm(x(t)),y:cm(board(t)),tip:mount.tip+Math.PI/2 };
    }
    if (top) {
      block('maple',[(q.length+.012)/2,.006,0],[q.length-.012,.023,.056]);
      s.draw.at(-1).mount = mount;
    }
    const corners = arch.flatMap(([u,w,h]) => [0,top ? h : -h].flatMap(v => [-w,w].map(z => [
      x(0)+(u*Math.cos(mount.tip)-v*Math.sin(mount.tip))/100,
      board(0)+(u*Math.sin(mount.tip)+v*Math.cos(mount.tip))/100,z/100])));
    s.bounds(q.of,corners,.006);
  }
  const path = [[axis,pin(0)+.034,-.065],...Array.from({length:49},(_,i)=>[x(i/48),pin(i/48)+.034,-.065])];
  const radius = neck.height/2;
  add(neck.of,[0,0,0],{line:path.map(point),radius:cm(radius)});
  weigh(neck.of,Math.PI/4*1.14*neck.length*neck.height*neck.width);
  for (const sign of [-1,1]) {
    const strip = path.map(([u,y])=>point([u,y,-.065+sign*radius*.94]));
    add('brass',[0,0,0],{line:strip,radius:.52});
    weigh('brass',neck.length*.092*.0018);
  }
  s.bounds(neck.of,path,radius);
}

export function compile(p,fit,g,s) {
  frame(s,p,g);
  const ref = fit.data, voices = [], pick = p.player;
  let body=1, loss=1;
  for (const [i,q] of g.all('plate').entries()) {
    const base = ref.plates[i];
    body *= Math.sqrt(speed(q.of,base.of)*(q.wall/base.wall)*(base.width/q.width)*(base.length/q.length));
    loss *= (material(q.of).loss/material(base.of).loss)**.08;
  }
  const rows = courses(p,g);
  // The tabs pivot on a thin rail that follows the pluck points.
  const rail = rows.map(({u,lo,length})=>[u,lo+length*pick.at+pick.height/2,-.008]);
  rail.unshift([layout(p).axis,rail[0][1],-.018]);
  rail.push([rail.at(-1)[0],rows.at(-1).hi,-.028]);
  s.add('brass',[0,0,0],{line:rail.map(s.point),radius:.22});
  s.weigh('brass',Math.PI*.0022**2*p.table.length);
  s.bounds('brass',rail,.003);
  groups(rows,4,group=>{
    const corners = [];
    for (const {q,note,u,lo,hi,length} of group) {
      const channel = voices.length, base = ref.strings[channel], pin = p.pins;
      const z = 0;
      s.shaft(pin.of,[u,hi,z-pin.depth],pin.width/2,pin.depth,'z');
      s.shaft(pin.of,[u,hi+.036,-.014],pin.height*.38,.018,'z');
      // The C and F ferrules stay red and black while the wires move.
      const colour = note%12===0 ? 'red' : note%12===5 ? 'black' : 'cream';
      s.rod('bone',[u,lo-.015,z],.003,.024,'y',null,colour);
      const ratio = wire(s,q,[[u,lo,z],[u,hi,z]],channel,base,corners,length);
      s.draw.at(-1).colour = 'blue';
      s.draw.at(-1).motion.move = [0,0,.26];
      const at = [u,lo+length*pick.at,z-.008];
      s.block(pick.of,at,[pick.width,pick.height,pick.wall],{channel,pivot:s.point(rail[channel+1]),roll:-.78});
      s.draw.at(-1).colour = 'blue';
      corners.push([u,hi+.044,z-pin.depth]);
      const controls = response(q,base,ratio,loss,true);
      controls.pos *= (material(pick.of).hard/material(ref.player).hard)**.25;
      controls.posY = pick.at/ref.at;
      controls.snap = body;
      voices.push({ part:q.bank+q.index,note,channel,ratio,controls });
    }
    s.bounds(p.pins.of,corners,.01);
  });
  const {x,board} = layout(p);
  return fitted(fit.type,fit.model,{lengths:rows.map(r=>r.length)},[[x(.4),board(.4),0]],
    voices,(note,force)=>stringFrame(voices,note,force).slice(0,voices.length));
}
