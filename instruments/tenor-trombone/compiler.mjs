import { bend, section } from '../../parts/tube/part.mjs';
import { bell } from '../../parts/bell/part.mjs';
import { lips } from '../../parts/lips/part.mjs';
import { cup } from '../../parts/mouthpiece/part.mjs';
import { cm, fitted, material } from '../../tools/instruments/core.mjs';

export const optional = ['length','wall','lift','outlet'];

export function reference(g, { bore:b, outer:s, return:t, flare:f, cup:p, player }) {
  return { span: p.length-p.seat + 2*b.length + Math.PI*(s.bend+t.bend) + t.length + f.span,
    bore:b.bore, rim:f.rim, wall:t.wall, of:f.of, width:player.width,
    throat:p.throat, cup:p.cup, depth:p.depth };
}

// Choose the same partial as finger() in Brass.cpp, including its seventh penalty.
function position(note) {
  const hz = 440 * 2 ** ((Math.max(40,Math.min(77,note))-69)/12);
  let best = Infinity, steps = 0;
  for (let n=1; n<=16; n++) {
    const st = 12*Math.log2(n*58.27/hz), v = Math.round(st);
    const cost = v + ([7,11].includes(n) ? 3 : n>=13 ? 1.5 : n===1 ? 8 : 0) + Math.abs(st-v);
    if (v>=0 && v<=6 && cost<best) { steps = v; best = cost; }
  }
  return steps;
}

export function compile(parts,fit,g,shop) {
  const { rack, bore:b, outer:s, return:t, flare:f, player, cup:p } = parts;
  const { plank, shaft, box, pipe, bounds, draw, lathe, weigh } = shop;
  function sleeve(of, u, y, r, length, motion) {
    section(shop,{ of, wall:.001 },[u,y,0],[[0,2*r],[length,2*r]],false,'x');
    draw.at(-1).motion = motion;
  }
  const x = -.21, end = x+b.length, rear = x-t.length;
  const low = rack.lift, high = low+2*s.bend, top = high+2*t.bend;
  const shoe = -.125;
  const mounted = shop.hold('brass',{ grip:[x,low,0],height:1.46,seat:[x+.033,low-b.bore/2-b.wall,0] });
  if (!mounted) plank(rack.of,[shoe,rack.height/2,0],[rack.width,rack.height,rack.depth]);
  if (!mounted) for (const u of [x-.075,x+.044]) {
    const y = u<x ? high : low;
    shaft('iron',[u,rack.height,0],.004,y-rack.height);
    shaft('rubber',[u,y-.013,0],.011,.009);
    box('iron',[u,(rack.height+y)/2,0],[.022,y-rack.height,.022]);
  }
  const mouth = [x-p.length+p.seat,low,0];
  lips(shop,player,mouth);
  for (const q of draw.slice(-2)) q.motion = { channel:0, move:[0,q.motion==='upper' ? .14 : -.14,0] };
  cup({...shop,box(){}},p,mouth);
  const left=mouth[0]-2*player.radius, right=x+1.8*p.seat;
  box(p.of,[(left+right)/2,low,0],[right-left,p.rim,p.rim]);
  for (const y of [low,high]) {
    section(shop,b,[x,y,0],[[0,b.bore],[b.length-.012,b.bore]],false,'x');
    sleeve(s.sleeve,x,y,.0074,.054);
  }
  shaft(s.sleeve,[x+.033,low,0],.004,high-low);
  bounds(b.of,[[x,low,0],[end,high,0]],.01);

  const start = end-s.slide, motion = { channel:1, move:[1,0,0] };
  const bow = [[start,low,0],...bend(end,low,0,s.bend,1,0),[start,high,0]];
  pipe({ ...s, finish:s.of, bore:b.bore+2*b.wall+.0002 },bow,2*s.slide+Math.PI*s.bend,motion);
  for (const y of [low,high]) for (const u of [start,end-.024])
    sleeve(s.sleeve,u,y,.0078,.024,motion);
  shaft(s.of,[start+.014,low,0],.004,high-low,'y',motion);
  shaft(s.sleeve,[end+.014,low-.012,0],.002,.026,'x',motion);
  shaft('cork',[end+.014,low-.012,0],.004,.009,'y',motion);
  bounds(s.of,bow,.014);

  const loop = [[x,high,0],...bend(rear,high,0,t.bend,-1,0)];
  pipe({ ...t, inlet:t.bore, bore:t.outlet },loop,t.length+Math.PI*t.bend);
  for (const y of [high,top]) sleeve(t.sleeve,rear,y,.011,.045);
  for (const u of [rear+.03,x-.022]) shaft(t.of,[u,high,0],.0037,top-high);
  shaft(t.of,[rear+.03,(top+high)/2,-.008],.016,.016,'z');
  bounds(t.of,loop,.016);
  const flare = bell(f,{ ...t, bore:t.outlet },f.span);
  lathe(f.finish,[rear,top,0],flare.rings);
  weigh(f.of,flare.volume);
  box(f.of,[rear+f.span/2,top,0],[f.span+f.bead,2*f.rim,2*f.rim]);
  for (const q of draw) if (q.motion) q.colour = 'blue';

  const r = fit.data, { span } = reference(g,parts);
  const loss = Math.sqrt(material(f.of).loss*material(b.of).loss)/material(r.of).loss * (r.wall/t.wall);
  const controls = {
    damp: ((f.rim/r.rim)*(r.bore/b.bore)*(r.span/span)/loss)**.25,
    pos: ((p.throat/r.throat)*(r.cup/p.cup)*Math.sqrt(r.depth/p.depth))**.25,
    posY: player.width/r.width
  };
  return fitted(fit.type,fit.model,{},[[rear+f.span,top,0]],
    [{ note:0, part:'bore', channel:0, ratio:r.span/span, controls }],
    (note,force) => [force, force*Math.min(cm(s.slide-.025),cm(span/2*(2**(position(note)/12)-1)))]);
}
