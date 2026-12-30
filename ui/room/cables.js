// A patch lead never enters the Table's audio-string list. Positions below are
// local to the case, shared by brasswork, cord ends and the pointer.
(function (W) {
'use strict';
const T = W.S88Tabletop, C = W.S88C, msg = W.S88L10n.t;
const ink = [.011,.012,.014], blue = [.034,.17,.55], linen = [.74,.65,.45], brass = [.57,.32,.095];
function sockets(t) {
  if (t.seq) return W.S88RoomSeq.ports(t.kind==='drumgrid').map(([name,x],i)=>({
    pos:W.S88RoomSeq.point(x,-20.5,.16),roll:W.S88RoomSeq.roll,
    kind:i===3?'mod':i===2?'note':'clock',input:!i,port:0
  }));
  const jack = (pos,port=0,input=false) => ({pos,port,input,kind:input?'note':'clock'});
  if (t.kind==='mainspring') return [jack([0,27,0])];
  if (t.kind==='stepgears') return T.kind(t.kind).gear.arbors.map(([x,z],i)=>jack([x,28,z],i));
  if (t.box) {
    // The box includes knob clearance. Seat the washers on the fitted
    // vent rail, using the same origin and slope as the synth's deck.
    const body = W.S88RoomSynth?.laid.get(t.slot), deck = body?.look.lies;
    const roll = deck?.roll || 0, fit = body?.fit || 1;
    const w = deck ? deck.wide*fit : t.box[0];
    const rail = Math.min(5.8*fit,w*.13);
    const scale = Math.min(1,rail/3.8,w/30);
    const z = deck ? -deck.length*fit+rail/2 : -t.box[1]/2+rail/2;
    const y = T.lift(t.box)+(deck ? deck.y*fit : t.box[2]);
    const back = deck ? deck.z*fit : 0;
    const socket = n => ({
      pos:[w/2-rail*1.22-(2+4.25*n)*scale,y-z*Math.sin(roll),back+z*Math.cos(roll)],
      input:true,port:n ? n-1 : 0,kind:n?'mod':'note',roll,scale
    });
    return Array.from({length:5},(_,i)=>socket(i));
  }
  if (t.kind==='speaker' || T.stands?.PLAYED?.includes(t.kind)) {
    const h = T.sizeOf(t)[2];
    return [jack(t.kind==='speaker'?[8,h,-10]:[0,h,0],0,true)];
  }
  return [];
}
const here = (c,t,j) => c[4]===j.kind && (j.input ? c[2]===t.slot && c[3]===j.port : c[0]===t.slot && c[1]===j.port);
function along(j,h) {
  const [x,y,z] = j.pos, a = j.roll || 0;
  return [x,y+h*Math.cos(a),z+h*Math.sin(a)];
}
function draw(P,t,state,active) {
  for (const j of sockets(t)) {
    const lead = state.cables?.find(c=>here(c,t,j)), k = j.scale || 1;
    const ring = (h,r,d,mat,c,glow=0)=>{
      const [x,y,z] = along(j,h*k);
      P.part('tube',mat,c,{x,y,z,roll:j.roll,size:[r*k,d*k,r*k],glow});
    };
    const lit = j.input && active?.kind===j.kind && active.targets.includes(t.slot);
    ring(-.12,1.61,.62,'rubber',ink);
    ring(.27,1.42,.44,'brass',brass);
    ring(.53,1.14,.15,'enamel',lit ? linen : j.input ? ink : blue,lit ? .8 : 0);
    ring(.65,.82,.19,'chrome',brass);
    ring(.76,.58,.1,'rubber',ink);
    if (lead) {
      ring(1.61,.57,1.8,'brass',brass);
      ring(3.62,.83,2.78,'rubber',colour(j.kind));
      for (const h of [2.7,3.1,4.82]) ring(h,.87,.15,'metal',h>4 ? brass : ink);
      ring(5.25,.6,.72,'rubber',ink);
    }
  }
}
const colour = kind => kind==='clock' ? linen : kind==='mod' ? [.035,.38,.23] : blue;
// Short straight strain reliefs turn into a hanging span. Ease the
// horizontal run into the bends, with gravity always in world Y.
function path(a,b) {
  const d = Math.hypot(a[0]-b[0],a[2]-b[2]);
  const sag = Math.min(24,.17*d+2), pts = [];
  for (let i=0;i<=40;i++) {
    const t = i/40, u = t*t*(3-2*t);
    const drop = sag*(Math.cosh(1)-Math.cosh(2*u-1))/(Math.cosh(1)-1);
    pts.push([a[0]+u*(b[0]-a[0]),Math.max(.6,a[1]+u*(b[1]-a[1])-drop),
      a[2]+u*(b[2]-a[2])]);
  }
  return pts;
}
function lines(q,out,active,put,lay) {
  const end = (slot,kind,input,port=0) => {
    const t = T.at(q,slot);
    const j = t && sockets(t).find(j=>j.kind===kind && j.input===input && j.port===port);
    if (!j) return;
    const k = j.scale || 1;
    const tip = out(t,along(j,5.45*k));
    const neck = out(t,along(j,7*k));
    const bend = out(t,along(j,9*k));
    return {tip,neck,bend,t};
  };
  function span(i,a,b) {
    const [x,,z] = a.tip;
    const d = Math.hypot(x-b.tip[0],z-b.tip[2]);
    const ends = [a,b].map((e,n)=>{
      // Clear the back lip before falling below a sloped panel.
      const p = e.bend.slice(), other = n ? a : b;
      if (e.t?.seq) {
        const angle = e.t.turn*Math.PI/180;
        const dx = Math.sin(angle), dz = -Math.cos(angle);
        const back = (other.tip[0]-p[0])*dx+(other.tip[2]-p[2])*dz;
        const reach = Math.min(18,Math.max(0,18-back*.32));
        p[0]+=dx*reach;
        p[2]+=dz*reach;
      }
      return p;
    });
    const run = lay && d>135 && b.t ?
      lay('lead'+i,'g'+a.t.slot,'g'+b.t.slot,...ends,[a.t.x,a.t.y],[b.t.x,b.t.y]) :
      path(ends[0],ends[1]);
    // Round each bend from the boot axis to the first free part of the span.
    const cut = Math.min(8,Math.floor(run.length/4));
    function boot(e,points) {
      if (!e.t) return [e.tip];
      const pts = [e.tip,e.neck], p = points[cut], q = points[1];
      for (let j=1;j<12;j++) {
        const u = j/12, v = 1-u;
        pts.push(p.map((x,k)=>v**3*e.neck[k]+3*u*v*v*e.bend[k]+
          3*u*u*v*q[k]+u**3*x));
      }
      return pts;
    }
    return [...boot(a,run),...run.slice(cut,-cut),...boot(b,run.slice().reverse()).reverse()];
  }
  for (const [i,[from,p,to,input,kind]] of (q.cables||[]).entries()) {
    if (active?.instead===i) continue;
    const a = end(from,kind,false,p), b = end(to,kind,true,input);
    if (!a || !b) continue;
    const o = T.at(q,from), dest = T.at(q,to);
    const tick = kind==='clock', track = tick ? dest.seq.track : o.seq.track;
    const step = W.S88RoomSeq.playing(track);
    const lit = step>=0 && (tick ? step%2===0 : W.S88.status?.stepHits?.[track]);
    const pts = span(i,a,b);
    put(i,pts,colour(kind),lit ? .32 : 0,kind);
  }
  if (active?.tip) {
    const a = end(active.from,active.kind,false,active.fromPort);
    if (a) put(-1,span(-1,a,{tip:active.tip,bend:active.tip}),colour(active.kind),.42);
  }
}
function make(o) {
  const {table,stand,room,run,say} = o;
  let active, hand, tap, previous, index = -1;
  const show = () => { stand.patch(active); o.paint(); };
  const finish = () => { active = hand = tap = previous = null; index = -1; show(); };
  const args = (to,toPort=0) => ({toPort,from:active.from,fromPort:active.fromPort,kind:active.kind,to,
    ...(active.instead!=null && {instead:active.instead})});
  function start(from,kind,fromPort=0,instead) {
    active = {from,kind,fromPort,instead,targets:[]};
    const q = table();
    for (const t of q.things) {
      const inputs = sockets(t).filter(j=>j.input && j.kind===kind);
      if (inputs.some(j=>C.when('seq.plug',args(t.slot,j.port))) ||
          q.cables?.some(c=>c[0]===from && c[2]===t.slot && c[4]===kind)) active.targets.push(t.slot);
    }
    if (!active.targets.length) { say(msg('seq-no-target')); finish(); return; }
    say(msg(kind==='clock'?'seq-tick':kind==='mod'?'seq-cv':'seq-patch')); show();
  }
  function connect(to,remove=false,port=0) {
    const old = table().cables?.findIndex(c=>c[0]===active.from && c[2]===to &&
      c[4]===active.kind && c[3]===port && c[1]===active.fromPort);
    if (remove || old>=0) {
      const cable = old>=0 ? old : active.instead;
      if (cable!=null) run('seq.unplug',{cable});
    } else run('seq.plug',args(to,port));
    finish();
  }
  function jack(xy,r) {
    let best;
    const square = r>12;
    for (const t of table().things) for (const j of sockets(t)) {
      const [x,y,w] = room.at(stand.world(t,j.pos)), dx = x-xy[0], dy = y-xy[1];
      const d = square ? Math.max(Math.abs(dx),Math.abs(dy)) : Math.hypot(dx,dy);
      if (w>.5 && d<=r) { r=d; best={...j,slot:t.slot}; }
    }
    return best;
  }
  // A general view can lose a socket behind a wall on a narrow screen.
  // Fit the matching inputs themselves when leaving either half of a panel.
  function reveal() {
    if (!o.reveal?.()) return;
    const pts = [];
    for (const slot of active.targets) {
      const t = T.at(table(),slot);
      for (const j of sockets(t)) if (j.input && j.kind===active.kind) {
        const [x,h,y] = stand.world(t,j.pos);
        for (const dx of [-20,20]) for (const dy of [-24,24]) pts.push([x+dx,y+dy,h]);
      }
    }
    if (pts.length) room.near(pts,0,1.1,true);
  }
  function target(xy) {
    const hit = jack(xy,28);
    if (hit?.input && hit.kind===active.kind) return [hit.slot,hit.port];
    const id = room.pick(...xy,18)?.id;
    return [id?.[0]==='g' ? +id.slice(1) : -1,0];
  }
  function announce() {
    const q = table(), t = T.at(q,active.targets[index]);
    if (!t) return;
    const plugged = q.cables?.some(c=>c[0]===active.from && c[1]===active.fromPort && c[2]===t.slot && c[4]===active.kind);
    const port = msg(active.kind==='note'?'seq-note-out':'seq-clock-out');
    const number = T.at(q,active.from)?.kind==='stepgears' ? ' '+(active.fromPort+1) : '';
    say(msg('seq-choice',{action:msg(plugged?'seq-unplug':'seq-plug'),name:T.called(q,t),port:port+number}));
    room.hover('g'+t.slot);
  }
  return {
    watching:id=>tap?.id===id,
    begin(ev,xy,others) {
      tap = null; // another finger starts a pinch
      if (others || hand || ev.altKey) return false;
      const touch = ev.pointerType==='touch', j = jack(xy,touch?22:12);
      if (!j && !active && (ev.button===0 || ev.button===2)) {
        // Observe the camera gesture without capturing it.
        const cable = stand.leadAt(xy,touch?12:7,touch);
        if (cable>=0) tap={id:ev.pointerId,xy,cable,touch,right:ev.button===2};
        return false;
      }
      if (ev.button!==0) return false;
      if (active) { hand={id:ev.pointerId,xy,second:true}; return true; }
      if (!j) return false;
      const q = table();
      if (j.input) {
        const i = q.cables?.findIndex(c=>c[2]===j.slot && c[4]===j.kind && c[3]===j.port);
        if (!(i>=0)) return false;
        const [from,p] = q.cables[i];
        start(from,j.kind,p,i);
      } else start(j.slot,j.kind,j.port);
      if (active) hand={id:ev.pointerId,xy};
      return true;
    },
    move(ev,xy) {
      if (tap?.id===ev.pointerId && Math.hypot(xy[0]-tap.xy[0],xy[1]-tap.xy[1])>=5)
        tap = previous = null;
      if (hand?.id!==ev.pointerId) return false;
      hand.last = xy;
      if (Math.hypot(xy[0]-hand.xy[0],xy[1]-hand.xy[1])>5) {
        if (!hand.drag && !hand.second) reveal();
        hand.drag=true;
        const h = 99, p = room.floor(...xy,h);
        if (p) active.tip=[p[0],h,p[1]];
        show();
      }
      return true;
    },
    end(ev,xy) {
      if (tap?.id===ev.pointerId) {
        const {cable,touch,right,xy:origin} = tap;
        tap = null;
        if (ev.type!=='pointerup') return false;
        if (xy && Math.hypot(xy[0]-origin[0],xy[1]-origin[1])>=5) return true;
        const now = performance.now();
        if (touch || right || (previous?.cable===cable && now-previous.time<330)) {
          previous = null;
          run('seq.unplug',{cable});
        } else previous = {cable,time:now};
        return true;
      }
      if (hand?.id!==ev.pointerId) return false;
      const g=hand; hand=null;
      if (ev.type!=='pointerup') finish();
      else if (g.second || g.drag) {
        const [to,port]=target(g.last || g.xy);
        if (to>=0) connect(to,false,port); else if (active.instead!=null) connect(-1,true); else finish();
      } else if (active.instead!=null) connect(-1,true);
      else reveal();
      return true;
    },
    key(ev,t) {
      const k=ev.key;
      if (ev.altKey || ev.metaKey || ev.ctrlKey || hand) return false;
      if (!active) {
        if (k.toLowerCase()!=='c' || !t) return false;
        const list=sockets(t).filter(j=>!j.input);
        const j=list.find(j=>j.kind===(ev.shiftKey?'clock':'note')) || list[0];
        if (!j) return false;
        start(t.slot,j.kind,j.port);
        if (active) { index=0; announce(); }
      } else if (/^[1-6]$/.test(k) && T.at(table(),active.from)?.kind==='stepgears') {
        active.fromPort = Number(k)-1;
        announce();
      } else if (k==='Escape') { finish(); say(msg('seq-cancel')); }
      else if (['Tab',',','.'].includes(k)) {
        const n=active.targets.length;
        index=(index+(k===',' || ev.shiftKey?-1:1)+n)%n; announce();
      } else if (['Enter','Delete','Backspace'].includes(k)) connect(active.targets[Math.max(0,index)],k!=='Enter');
      else return false;
      return true;
    },
    start(from,kind) { start(from,kind); if (active) reveal(); },
    over:xy=>!!active || !!jack(xy,10),off:finish
  };
}
W.S88RoomCables = {make,sockets,draw,lines,path};
})(window);
