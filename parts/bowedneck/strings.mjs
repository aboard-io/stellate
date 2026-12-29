import { fitted, material } from '../../tools/instruments/core.mjs';
import { wire, stringFrame } from '../string/part.mjs';
import { stroke } from './shop.mjs';

// At constant pull the pitch rule belongs to the shared wire. Map extra
// loss to faster decay, and to a softer attack or a more distant bow.
export function response(p, ref, ratio, loss, plucked) {
  const drag = loss * (material(p.of).loss/material(ref.of).loss)**.16 / ratio**.12;
  return plucked ? { damp:1/drag, pos:1/Math.sqrt(drag) }
    : { damp:drag, posY:Math.sqrt(drag) };
}

function bow(s, p, at, channel) {
  const z = p.length/2, r = p.diameter/2;
  const motion = { channel, vector:channel+1, roll:1 };
  const line = (of, path, radius) => stroke(s,of,path,radius,motion,at);
  line(p.of, [[0,0,-z],[0,0,z-.038]], .00155);
  line(p.stick, [[0,.025,-z],[0,p.arch ? .037 : .02,-z*.65],[0,p.arch ?? .016,0],[0,p.arch ? .037 : .021,z*.65],[0,.026,z]],r);
  line(p.stick, [[0,0,-z],[0,.024,-z+.004]],r*1.2);
  line('ebony', [[0,.005,z-.043],[0,.018,z-.042],[0,.018,z-.012],[0,.007,z-.012],[0,.006,z-.044]],.006);
  line('silver', [[0,.026,z-.095],[0,.024,z-.058]],r+.001);
  s.box(p.stick,[at[0],at[1]+(p.arch ? .022 : .014),0],[.016,p.arch ? .058 : .04,p.length+.014]);
}

export function play(s, parts, fit, strings, paths, body, loss, outlet, between = false) {
  const ref = fit.data, pick = parts.player.type === 'pick', player = parts.player;
  const hardness = (material(player.of).hard/material(ref.player).hard)**(pick ? .25 : .2);
  const voices = strings.map((p,i) => {
    const base = ref.strings[i], line = paths[i];
    const ratio = wire(s,p,line,i,base,null,Math.abs(line[1][0]-line[0][0]));
    const controls = response(p,base,ratio,loss,pick);
    if (pick) {
      controls.pos *= hardness;
      controls.posY = player.at/ref.at;
      controls.snap = body;
    } else {
      controls.pos = hardness;
      // The three orchestral patches omit dens. Their bridge influences
      // the bow point instead. Leave all defaulted controls absent.
      if ([10,11,12].includes(fit.model)) controls.posY /= body**.25;
      else controls.dens = body;
    }
    return { part:Object.keys(parts).find(id=>parts[id]===p), channel:i, note:p.note, ratio, controls };
  });
  const n = strings.length, at = pick ? player.at : .09;
  const contact = paths.map(([a,b]) => b.map((v,i)=>v+(a[i]-v)*at));
  const [x] = contact[0];
  const y = between ? (contact[0][1]+contact[1][1])/2 : Math.max(...contact.map(p=>p[1]));
  if (pick) {
    const motion = { vector:n };
    s.shaft(player.of,[x,y,-.055],player.wall/2,player.height,'y',motion);
    stroke(s,player.of,[[0,0,0],[0,.004,.009],[0,.012,.012]],player.wall/2,motion,[x,y,-.055]);
    s.box(player.of,[x,y+player.height/2,0],[player.width,player.height+player.wall,parts.bridge.depth]);
  } else bow(s,player,[x,y+(between ? 0 : .002),0],n);
  return fitted(fit.type,fit.model,{ notes:strings.map(p=>p.note), gauges:strings.map(p=>p.diameter) },
    [s.place(outlet)], voices, (note,force) => {
      const frame = stringFrame(voices,note,1).slice(0,n);
      const i = frame.indexOf(1), [,h,z] = contact[i];
      const a = contact[Math.max(0,i-1)], b = contact[Math.min(n-1,i+1)];
      const angle = between ? 0 : Math.atan((a[1]-b[1])/(b[2]-a[2]));
      const travel = (player.length || 0)*.19;
      // A captive hair presses the inside face of either string.
      const lift = between ? h-y+(i ? -.0017 : .0017) : h-y+Math.tan(angle)*z;
      const motion = pick ? [0,(h-y)*100,z*100+5.9] :
        [angle,0,(lift-Math.sin(angle)*travel)*100,Math.cos(angle)*travel*100];
      return [...frame,...motion].map(v=>v*force);
    });
}
