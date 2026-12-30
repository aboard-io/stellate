// Floor cabinets for S88SynthLook.make. The deck, the print and the hand
// share one coordinate system. Like the racks, all knobs share three meshes.
(function (W) {
'use strict';
const A = W.S88SynthParts, paint = W.S88SynthLook.paint;
const ink = [.009,.011,.013], steel = [.065,.074,.083], ivory = [.82,.79,.69];
const wood = [.235,.097,.042], dark = [.026,.029,.032], nickel = [.43,.44,.42];
const mint = [.042,.75,.225], amber = [1,.45,.045], ruby = [1,.06,.012];
const clip = v => Math.min(1, Math.max(0, v));
function shapes(K) {
  const tile = A.print();
  tile.rect(0,0,1,1,0);
  return {
    plate: K.box(1,1,1,.009), rim: K.box(1,1,1,.085), tile,
    grip: K.lathe([[1,0],[.91,1],[.8,1.1],[0,1.1]],16),
    top: K.lathe([[.75,1.09],[.7,1.19],[0,1.19]],16),
    index: K.join([K.box(.105,.028,.55),K.at(0,1.2,-.42)]),
    bottle: K.lathe([[.87,0],[1,.08],[1,.8],[.93,.92],[.7,.98],[0,1]],24),
    screw: K.lathe([[1,0],[1,.23],[.84,.53],[.01,.55]],12),
    // The saddle dips under the finger. The ends catch two lines of light.
    cap: A.extrusion(1.32, [[-1.22,0],[-1.22,.62],[-1.06,.74],[-.77,.72],
      [-.46,.55],[0,.49],[.46,.55],[.77,.72],[1.06,.74],[1.22,.62],[1.22,0]],.055),
    cheek: A.extrusion(2, [[-45,64],[-45,105],[-35,105],[-30,85],
      [34,75],[44,75],[44,64]],.31),
    videoCheek: A.extrusion(2, [[-37,64],[-37,106],[-29,106],[33,76],[38,76],[38,64]],.28),
    rail: A.extrusion(1, [[-5,-4],[-5,-.3],[-4,.6],[-2,1],[2,1],
      [4,.5],[5,-.7],[5,-3],[4,-4]],.08)
  };
}
const part = (P, shape, mat, c, x,y,z, size, glow = 0, turn = 0) =>
  P.part(shape,mat,c,{ x,y,z,size,glow,turn });
const block = (P,c,x,y,z,w,h,d,mat = 'enamel',round = false,glow = 0) =>
  part(P,round ? 'rim' : 'plate',mat,c,x,y,z,[w,h,d],glow);
const pad = (P,c,x,y,z,w,d,glow = 0,turn = 0) =>
  part(P,'tile','enamel',c,x,y,z,[w,1,d],glow,turn);
const bolt = (P,x,z,r = .22) => {
  part(P,'screw','chrome',nickel,x,.16,z,r);
  pad(P,ink,x,.17 + .56*r,z,r*1.35,r*.25,0,.6);
};
function frame(P,w) {
  block(P,dark,0,68,-1,w-3,8,86);
  P.in({ y:79,roll:.15 }, () => block(P,dark,0,-5.3,0,w-3,10,68));
  block(P,ink,0,93,-40,w-2,23,10);
  block(P,steel,0,104.5,-39.5,w-2,1.4,10);
  for (const s of [-1,1]) {
    part(P,'cheek','walnut',wood,s*(w/2-1),0,0,1);
    const x = s*(w/2-10);
    block(P,steel,x,34,0,7.8,61,22,'metal',true);
    block(P,dark,x,34,11,6.4,58,1);
    block(P,dark,x,3,0,8,4,67,'rubber',true);
    block(P,nickel,x,5,0,7.7,.5,65,'metal');
    for (const t of [-1,1]) block(P,ink,x,.65,t*30,7,1.3,6);
  }
  block(P,dark,0,67,-10,w-21,5,5);
  block(P,dark,0,77,-39,w-3,12,10);
  part(P,'rail','rubber',dark,0,74,39.6,[w-4,1,1]);
  block(P,nickel,0,73,34.7,w-4,2,.64,'aluminium');
}
function sequencer(P) {
  for (const s of [-1,1]) {
    const x = s*27;
    block(P,ink,x,2,0,5,4,41,'rubber',true);
    block(P,nickel,x,4,0,4.7,.46,40,'metal');
    block(P,steel,x,43,0,4,78,12,'metal',true);
    block(P,dark,x,42,6,3,67,.7);
    block(P,steel,x,80,0,5,3,39,'metal',true);
  }
  block(P,steel,0,64,-3,54,5,3,'metal');
  P.in({y:94,roll:.32},()=>{
    block(P,ink,0,-4,0,71,7.9,49.8,'metal',true);
    for (const s of [-1,1]) {
      block(P,wood,36*s,-3.7,0,1.98,9.4,50.6,'walnut',true);
      block(P,nickel,34.96*s,-.2,0,.17,1,49.8,'aluminium');
      for (const z of [-23.5,-15.6,22.6]) bolt(P,33.7*s,z,.33);
      block(P,nickel,0,-.34,24.65*s,70,.86,.31,'aluminium');
    }
    for (let j=0;j<4;j++) pad(P,nickel,16*j-24,.175,-15.3,14.8,.09);
  });
}
function videoStand(P,w,pose) {
  block(P,dark,0,67,-1,w-4,7,70);
  P.in(pose, () => block(P,steel,0,-3.6,0,w-4,7,67));
  // Compact console-height top crest / bridge (y = 100..105.5 cm)
  block(P,dark,0,102.5,-33.5,w-3,6,6.5);
  block(P,steel,0,105.6,-33.5,w-3,.7,6.5,'lacquer',false,.06);
  for (const s of [-1,1]) {
    part(P,'videoCheek','walnut',wood,s*(w/2-1),0,0,1);
    const x = s*(w/2-9);
    block(P,steel,x,34,0,6.8,61,18,'metal',true);
    block(P,dark,x,34,9,5.4,58,.9);
    block(P,dark,x,3,0,7.2,4,58,'rubber',true);
    block(P,nickel,x,5,0,6.8,.45,56,'metal');
    for (const t of [-1,1]) block(P,ink,x,.65,t*25,6.4,1.3,5.5);
  }
  block(P,dark,0,65,-8,w-20,4.5,4.5);
  part(P,'rail','rubber',dark,0,74,34.5,[w-4,1,1]);
  block(P,nickel,0,73,30.2,w-4,1.6,.6,'aluminium');
}
function knob(P,q) {
  const { x,z,r } = q, turn = (q.max === q.min ? 0 : fraction(q) - .5)*4.85;
  part(P,'screw','rubber',dark,x,.16,z,[r*1.06,.08,r*1.06]);
  part(P,'grip','rubber',ink,x,.18,z,r);
  part(P,'top','lacquer',q.dim ? steel : q.colour,x,.18,z,r);
  part(P,'index','enamel',ink,x,.18,z,r,0,turn);
}
const fraction = q => clip(q.up ? q.up(q.live ?? q.value)/100 : ((q.live ?? q.value)-q.min)/(q.max-q.min || 1));
function control(P,q) {
  const { x,z,r,colour } = q;
  if (q.kind === 'knob') return knob(P,q);
  if (q.kind === 'switch') {
    const on = q.read ? q.read() : q.live ?? q.value;
    if (q.round && !q.width) {
      part(P,'bottle','rubber',ink,x,.18,z,[r,.45,r]);
      const d = .86*r;
      part(P,'bottle','lacquer',on ? colour : q.off,x,.54,z,
        [d,q.down ? .24 : .58,d],on ? .85 : 0);
      return;
    }
    if (q.tile || q.seam) {
      const w = q.tile ? 7.7 : 2.45;
      block(P,ink,x,.26,z,w,.3,w,'rubber',true);
      block(P,q.tile ? q.filled ? steel : dark : on ? ink : steel,
        x,.44,z,w-.45,.25,w-.45,'lacquer',true);
      if (q.tile && q.filled)
        pad(P,colour,x,.58,z+2.45,5.6,on ? .55 : .22,on ? .7 : .1);
      return;
    }
    if (q.cell) {
      const hot = q.hot(), bright = on && !q.disabled;
      block(P,ink,x,.28,z,3.65,.32,3.58,'rubber',true);
      const c = bright ? hot ? [1,.34,.025] : [.86,.20,.012] :
        q.disabled ? dark : hot ? nickel : q.s%4 ? [.19,.185,.16] : [.39,.365,.3];
      block(P,c,x,.55,z,3.27,.64,3.18,'lacquer',true,bright ? hot ? 1 : .36 : 0);
      pad(P,bright ? ivory : ink,x,.88,z-.94,1.6,.155,bright ? .4 : 0);
      if (q.n?.a) pad(P,ruby,x,.88,z+.96,1.6,.19,.62);
      if (q.n?.p<100 || q.n?.r>1 || q.n?.g) pad(P,ivory,x+.93,.88,z,.32,.32,.6);
      return;
    }
    if (q.wing && q.strip) {
      block(P,ink,x,.25,z,q.width,.32,2.76,'rubber',true);
      block(P,ivory,x,.48,z,q.width-.31,.42,2.4,'paper');
      return;
    }
    if (q.width) {
      block(P,ink,x,.25,z,q.width,.32,2.86,'rubber',true);
      block(P,on ? amber : ivory,x,.48,z,q.width-.31,.42,2.48,'lacquer',true,on ? .32 : 0);
      return;
    }
    if (q.strip) {
      block(P,ink,x,.21,z,q.rowKey ? 2.42 : 3.77,.16,1.46,'rubber',true);
      block(P,on ? amber : ivory,x,.33,z,q.rowKey ? 2.19 : 3.51,.17,1.22,'paper',false,on ? .28 : 0);
      return;
    }
    block(P,ink,x,.25,z,2*r,.23,2*r,'rubber',true);
    block(P,on ? colour : q.off,x,.39,z,1.62*r,.31,1.62*r,'lacquer',true,on ? .92 : 0);
    return;
  }
  const u = z + (.5 - fraction(q))*q.travel;
  block(P,dark,x,.185,z,.39,.06,q.travel+.55);
  pad(P,ink,x,.22,z,.23,q.travel+.43);
  pad(P,nickel,x+.18,.224,z,.036,q.travel+.55);
  block(P,steel,x,.38,u,.48,.42,.58,'metal');
  part(P,'cap','ivorySubstitute',q.dim ? steel : colour,x,.51,u,1);
  pad(P,ink,x,1.03,u,1.31,.135);
  for (const s of [-1,1]) pad(P,ivory,x,1.26,u+.98*s,1.16,.065);
}
function meter(P,b,px,v) {
  const { x,z,w,h } = b;
  if (b.needle) {
    block(P,steel,x,.33,0,9.25,.66,8.6,'metal',true);
    block(P,ink,x,.57,0,8.8,.56,8.2,'rubber',true);
    pad(P,[.75,.49,.22],x,.87,0,8.1,7.3,.31);
    for (let i = -10; i <= 10; i++) {
      const a = i*.074;
      pad(P,i > 6 ? ruby : ink,x+4.8*Math.sin(a),.91,2.55-4.8*Math.cos(a),
        .07,i%2 ? .32 : .66,0,a);
    }
    const a = (v-.5)*1.48;
    pad(P,ink,x+2.57*Math.sin(a),.96,2.55-2.57*Math.cos(a),.082,5.14,0,a);
    block(P,ink,x,1,2.87,3,.25,1.56,'rubber',true);
    return;
  }
  block(P,ink,x,.24,z,w+.24,.23,h+.36);
  const n = px > 3 ? 24 : 10;
  for (let j = 0; j < n; ++j) {
    const on = v*n >= j+.5, c = j === n-1 ? ruby : j/n > .72 ? amber : mint;
    pad(P,on ? c : dark,x,.37,z+h*(.5-(j+.5)/n),w,h*.74/n,on ? 1 : 0);
  }
}
// One silk screen per face. Its identity excludes settings, so a drag never
// has to cut fresh lettering or allocate another mesh in the stand.
function lettering(p) {
  const a = A.print(), word = (s,x,z,h,w) => a.word(String(s).toUpperCase(),x,z+h*.45,h,.195,'guide',w);
  for (const [x,z,u,v] of p.links||[]) a.line(x,z,u,v,.085,.195);
  for (const q of p.words) word(...q);
  for (const q of p.controls) {
    const { x,z,r,kind } = q;
    if (q.tile || q.seam) {
      if (q.tile && q.filled) a.word(q.legend,x,z+.6,1.68,.61,'guide',6.6);
      else if (q.direction?.length) {
        const y=.72;
        if (q.direction.length===1 && q.direction[0].edge?.kind && q.direction[0].edge.kind!=='all') {
          const kind=q.direction[0].edge.kind;
          if (kind==='lows') {
            a.line(x-.65,z-.65,x-.65,z+.65,.22,y);
            a.line(x-.65,z+.65,x+.65,z+.65,.22,y);
            a.line(x-.65,z-.65,x+.65,z+.65,.22,y);
            a.rect(x-.2,z+.25,.6,.45,y);
          } else if (kind==='highs') {
            a.line(x-.65,z-.65,x+.65,z-.65,.22,y);
            a.line(x+.65,z-.65,x+.65,z+.65,.22,y);
            a.line(x-.65,z-.65,x+.65,z+.65,.22,y);
            a.rect(x+.2,z-.25,.6,.45,y);
          } else if (kind==='loud') {
            a.rect(x,z,1.3,.7,y);
          } else if (kind==='quiet') {
            a.line(x-.65,z-.38,x+.65,z-.38,.18,y);
            a.line(x-.65,z+.38,x+.65,z+.38,.18,y);
            a.line(x-.65,z-.38,x-.65,z+.38,.18,y);
            a.line(x+.65,z-.38,x+.65,z+.38,.18,y);
          } else if (kind==='removed') {
            for (let k=0;k<8;k++) {
              const a0=k*Math.PI/4, a1=(k+1)*Math.PI/4;
              a.line(x+Math.cos(a0)*.66,z+Math.sin(a0)*.66,x+Math.cos(a1)*.66,z+Math.sin(a1)*.66,.16,y);
            }
            a.rect(x,z,.82,.2,y);
          } else if (kind==='listens') {
            for (let k=0;k<8;k++) {
              const a0=k*Math.PI/4, a1=(k+1)*Math.PI/4;
              a.line(x+Math.cos(a0)*.68,z+Math.sin(a0)*.68,x+Math.cos(a1)*.68,z+Math.sin(a1)*.68,.16,y);
            }
            a.rect(x,z,.46,.46,y);
          }
        } else {
          for (const {from,to} of q.direction) {
            const dx=Math.sign(to.x-from.x), dz=Math.sign(to.z-from.z);
            const len=Math.hypot(dx,dz)||1, ux=dx/len, uz=dz/len;
            a.line(x-ux*.65,z-uz*.65,x+ux*.58,z+uz*.58,.2,y);
            for (const sign of [-1,1])
              a.line(x+ux*.65,z+uz*.65,x+sign*uz*.48-ux*.1,z-sign*ux*.48-uz*.1,.2,y);
          }
        }
      } else if (!q.filled) {
        a.rect(x,z,q.seam ? 1 : 2,.2,.61);
        a.rect(x,z,.2,q.seam ? 1 : 2,.61);
      }
      continue;
    }
    if (q.strip) continue;
    if (kind === 'slider') {
      if (q.linear) {
        for (let j=-4;j<=4;j++)
          a.rect(x-1.1,z+j*q.travel/8,j%4 ? .46 : .82,.08,.195);
        continue;
      }
      if (q.command === 'optics.set') {
        for (let v=0; v<=100; v+=10) {
          const u=z+(.5-v/100)*q.travel;
          a.rect(x-1.35,u,v%50 ? .45 : .8,.07,.195);
          if (!(v%50)) word(v,x-2.8,u,.6,1.8);
        }
        continue;
      }
      for (const db of [0,-1,-2,-3,-4,-5,-6,-8,-10,-12,-15,-20,-25,-30,-40,-60]) {
        const u = z + (.5 - q.up(100*10**(db/20))/100)*q.travel;
        const long = db%5 === 0 || db === -3;
        a.rect(x-.66,u,long ? .72 : .4,.055,.195);
        if (long && x && !q.wing) word(db,x-1.34,u,.31,.56);
      }
      continue;
    }
    if (kind === 'knob') for (let j = -5; j <= 5; j++) {
      const t = .485*j, u = Math.sin(t)*r, v = -Math.cos(t)*r;
      a.line(x+u*1.05,z+v*1.05,x+u*1.24,z+v*1.24,.044*r+.015,.195);
    }
    if (q.icon==='power') {
      const cy=z+r*1.85, rad=.76, y=.195;
      for (let k=0;k<9;k++) {
        const a0=-Math.PI*.3+k*Math.PI*1.6/9, a1=-Math.PI*.3+(k+1)*Math.PI*1.6/9;
        a.line(x+Math.cos(a0)*rad,cy+Math.sin(a0)*rad,x+Math.cos(a1)*rad,cy+Math.sin(a1)*rad,.18,y);
      }
      a.line(x,cy-rad-.18,x,cy+.05,.2,y);
      continue;
    }
    if (q.icon==='grid') {
      const cy=z+r*1.85, y=.195;
      for (let gx=-1;gx<=1;gx++) for (let gz=-1;gz<=1;gz++)
        a.rect(x+gx*.58,cy+gz*.58,.36,.36,y);
      continue;
    }
    if (q.bare) continue;

    const h = q.wing ? 1.72 : q.hit ? 1.02 : Math.min(r*.58, p.cabinet === 'desk' ? .5 : 1);
    word(q.legend || q.label,x+(q.side ? .66 : 0),z+(q.side ? 0 : r*(q.wing ? 1.72 : q.part ? 1.71 : 1.5)),
      h,q.side ? .5 : q.span || Math.max(.95,2.11*r));
  }
  return a;
}
function scale(p) {
  const a = A.print();
  for (const b of p.bars) if (b.bridge) {
    a.word(b.number,b.x,8.64,.85,.23,'guide',3);
    if (b.needle) {
      a.word('VU',b.x,6.25,1.05,.23,'guide',4);
    } else {
      for (let j = 0; j <= 4; j++)
        a.word(String(-12*j),b.x+1.23,-6.27+3.25*j,.4,.22,'guide',.84);
    }
  }
  return a;
}
function samePose(a,b) {
  for (let i=0;i<16;i++) if (a[i]!==b[i]) return false;
  return true;
}
let current;
function make(p) {
  const video = p.cabinet === 'glitch', seq = !video && p.cabinet !== 'desk', w = p.wide;
  const lies = { ...p.pose, wide:w, controls:p.controls };
  for (const q of p.controls) {
    q.colour = paint(q.cap,ivory);
    q.off = q.colour.map(v => .12 + v*.45);
  }
  const names = p.controls.filter(q => q.strip);
  const type = 'type' + JSON.stringify([p.words,p.links,p.controls.map(q =>
    [q.x,q.z,q.r,q.legend || q.label,q.kind,q.icon,
      q.direction?.map(d => [d.from.cell,d.to.cell,d.edge?.kind])])]);
  let cache;
  function draw(P,{ px = 5, still = false, secs = 0 } = {}) {
    const detail = +(px > 4) + 2*+(px > 3);
    if (p.wing) {
      p.wing.pulse = Math.floor(secs*12)%7;
      p.wing.flow = still ? 0 : p.wing.hot();
      p.wing.frame=P.M;
      p.wing.time=secs;
      p.wing.still=still;
    }
    p.wing?.tick?.(P,secs,still);
    if (!seq && P.retain && cache && cache.meshes === P.meshes && detail === cache.detail &&
        samePose(cache.pose,P.M) && P.retain(p.kind || p.cabinet,cache.names)) {
      for (const update of cache.updates) update(still);
      P.list.push(...cache.rows);
      return;
    }
    const start = P.list?.length, updates = [], prints = [];
    // Remember the range and local frame of each moving part. Only replace
    // its transforms when its reading changes. Mesh order stays fixed.
    function moving(read, emit, calm = false) {
      const from = P.list?.length - start, frame = P.M, owner = P.own;
      let value = calm && still ? 0 : read();
      emit(value);
      if (!P.retain) return;
      updates.push(frozen => {
        if (calm && frozen) return;
        const next = read();
        if (value === next) return;
        value = next;
        const list = P.list, matrix = P.M, own = P.own;
        P.list = []; P.M = frame; P.own = owner;
        emit(next);
        for (let i = 0; i < P.list.length; i++) {
          const row = cache.rows[from+i], changed = P.list[i];
          row[1] = changed[1]; row[3] = changed[3]; row[4] = changed[4];
        }
        P.list = list; P.M = matrix; P.own = own;
      });
    }
    function bar(b) {
      if (b.needle || !P.retain) return moving(() => clip(b.hot()), v => meter(P,b,px,v),true);
      const from = P.list.length - start + 1;
      meter(P,b,px,0);
      const n = P.list.length - start - from;
      let lit = 0;
      updates.push(frozen => {
        if (frozen) return;
        const next = Math.round(n*clip(b.hot()));
        for (let j = Math.min(lit,next); j < Math.max(lit,next); j++) {
          const row = cache.rows[from+j];
          row[3] = j >= next ? dark : j === n-1 ? ruby : j/n > .72 ? amber : mint;
          row[4] = +(j < next);
        }
        lit = next;
      });
    }
    function print(face,colour,opts) {
      current = face;
      prints.push(face.id);
      // Mark raised lettering for the same treatment as printed faces.
      P.part(face.id,opts ? 'lacquer' : 'enamel',colour,opts || {how:[0,0,-1]});
    }
    if (seq) sequencer(P); else if (video) videoStand(P,w,p.pose); else frame(P,w);
    const pedal = p.controls.find(q=>q.pedal);
    if (pedal) {
      // The same switch is reachable on the lip when framed close.
      const h = pedal.down ? 2.4 : 3.3;
      block(P,ink,0,.55,14,.8,1,34,'rubber',true);
      block(P,steel,0,1.1,42,15,2.2,22,'metal',true);
      block(P,ink,0,h-1,44,13,2,16,'rubber',true);
      for (let j=-3;j<=3;j++) block(P,dark,0,h,44+j*2,11,.28,.62,'rubber',true);
      pad(P,pedal.down ? amber : mint,0,2.25,34,8,.75,.65);
      if (px>2) {
        const a = A.print();
        a.word(pedal.label.toUpperCase(),0,35.6,1.1,2.26,'guide',13);
        print({id:'pedal'+pedal.label,mesh:()=>a},ivory);
      }
    }
    P.in(p.pose, () => {
      if (!video && !seq) block(P,ink,0,-.65,1,w-4,1.4,66.4);
      if (pedal) {
        const {x,z} = pedal;
        block(P,steel,x,-1.4,z-1,17,3,7,'metal',true);
        for (const s of [-1,1]) block(P,ink,x+s*7.4,.1,z,1,1,5,'rubber',true);
      }
      for (const plate of p.plates) {
        const [x,z,width,d,c] = plate, colour = paint(c);
        moving(() => plate.strip?.dim, dim =>
          block(P,dim ? colour.map(v => v*.28) : colour,x,.08,z,width,.16,d));
      }
      if (!video && !seq) {
        if (p.wing) p.wing.draw(P,print,block,pad,updates);
        for (let x = 12; x < w/2-2; x+=4) for (const s of [-1,1]) {
          if (p.wing && x*s >= p.wing.field-18) continue;
          for (const z of [-31.44,33.75]) bolt(P,s*x,z);
          if (p.strips.some(t => t.x === x*s)) continue;
          block(P,steel,x*s,.08,1,3.91,.16,66);
          for (const z of [-22,20]) for (let i = -5; i <= 5; ++i)
            pad(P,ink,x*s,.195,z+i*.67,2.7,.29);
        }
      }
      if (px > 4) {
        current = { id:type, mesh:() => lettering(p) };
        print(current,ivory);
        if (names.length) {
          current = { id:'names'+type, mesh:() => {
            const a = A.print();
            for (const q of names) {
              if (q.wing) a.word(q.legend.toUpperCase(),q.x,q.z+.76,1.72,.71,'guide',26);
              else if (q.width) a.word(q.legend.toUpperCase(),q.x,q.z+.46,1,.71,'guide',q.width-.8);
              else a.word(q.legend,q.x,q.z+.22,.48,.44,'guide',3.18);
            }
            return a;
          } };
          print(current,ink);
        }
      }
      const owner = P.own;
      for (const [i,q] of p.controls.entries()) {
        // One copy of the spindle in the batch, instanced for every dial.
        if (owner && q.kind === 'knob')
          P.own = { kind:'console.knob', one:owner.id*10000+i, id:owner.id };
        if (q.wing && q.kind==='knob' && P.retain) {
          // A moving LFO only turns the index. Alternate two retained
          // matrices so the batch notices it without rebuilding the cap.
          control(P,q);
          const marker=P.list.at(-1), cap=P.list.at(-2), frame=P.M;
          const first=marker[1], second=first.slice();
          let prior=fraction(q);
          updates.push(()=>{
            cap[3]=q.dim ? steel : q.colour;
            const next=fraction(q);
            if (next===prior) return;
            prior=next;
            const a=(next-.5)*4.85,c=Math.cos(a)*q.r,s=Math.sin(a)*q.r;
            const matrix=marker[1]===first ? second : first;
            for (let j=0;j<3;j++) {
              matrix[j]=frame[j]*c+frame[j+8]*s;
              matrix[j+8]=frame[j+8]*c-frame[j]*s;
            }
            marker[1]=matrix;
          });
        } else moving(() => q.read ? q.read() : (q.live ?? q.value)+(q.dim ? 1000 : 0),
          () => control(P,q));
        P.own = owner;
      }
      for (const q of p.lamps) moving(() => clip(q.hot()), on =>
        part(P,'screw','lacquer',on > .05 ? q.c : dark,q.x,.25,q.z,q.r,on),true);
      for (const q of p.bars) if (!q.bridge) bar(q);
    });
    if (!video && !seq) P.in({ y:94,z:-33,roll:1.29 }, () => {
      block(P,ink,0,-1,0,w-4,2.2,20);
      for (const b of p.bars) if (b.bridge) {
        bar(b);
        if (!b.needle) for (let i = 0; i <= 8; i++)
          pad(P,nickel,b.x-1.18,.18,6.5-i*13/8,i%2 ? .37 : .72,.08);
      }
      if (px > 3) {
        current = { id:'scale'+p.bars.map(b => b.number).join(), mesh:() => scale(p) };
        print(current,ivory);
      }
      for (const s of [-1,1]) block(P,steel,s*10,.12,0,.19,.28,19);
    });
    if (P.retain) {
      const rows = P.list.slice(start);
      cache = { rows, updates, names:prints, pose:P.M, meshes:P.meshes, detail };
      for (const row of rows) row.fixed = true;
      for (const update of updates) update(still);
    }
    current = null;
  }
  return { lies, draw, size:seq ? [74,50,106] : [w,video ? 72 : 90,106] };
}
// At shelf size the strip colours, caps and bridge tell the whole story.
function small(P) {
  frame(P,120);
  P.in({ y:79,roll:.15 },() => {
    block(P,steel,0,0,0,115,1,66);
    for (let i = -6; i <= 6; i++) {
      const x = i*8.5;
      block(P,ink,x,.6,16,1,.3,24);
      part(P,'cap','enamel',i ? ivory : ruby,x,.9,14+i%4*3,3);
      for (let j = 0; j < 3; j++) part(P,'top','lacquer',[amber,mint,ivory][j],x,.6,-23+j*9,2.25);
    }
  });
  for (let i = -6; i <= 6; i++) block(P,mint,i*8.5,93,-34,3,12,4,'lacquer',false,.7);
}
W.S88ConsoleLook = { shapes, make, small, more: (K,name) => name === current?.id && Object.assign(current.mesh(),{ transient:true }) };
})(window);
