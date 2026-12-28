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
    grip: A.grip(K,'knurl','body',true), top: A.grip(K,'knurl','cap',true),
    fluted: A.grip(K,'knurl','body',false), index: A.grip(K,'knurl','mark',true),
    screw: K.lathe([[1,0],[1,.23],[.84,.53],[.01,.55]],12),
    // The saddle dips under the finger. The ends catch two lines of light.
    cap: A.extrusion(1.32, [[-1.22,0],[-1.22,.62],[-1.06,.74],[-.77,.72],
      [-.46,.55],[0,.49],[.46,.55],[.77,.72],[1.06,.74],[1.22,.62],[1.22,0]],.055),
    cheek: A.extrusion(2, [[-45,64],[-45,105],[-35,105],[-30,85],
      [34,75],[44,75],[44,64]],.31),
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
  block(P,steel,0,104.5,-40,w-2,1.4,11);
  for (const s of [-1,1]) {
    part(P,'cheek','walnut',wood,s*(w/2-1),0,0,1);
    const x = s*(w/2-10);
    block(P,steel,x,34,0,7.8,61,22,'metal',true);
    block(P,dark,x,34,11,6.4,58,1);
    block(P,dark,x,3,0,8,4,67,'rubber',true);
    block(P,nickel,x,5,0,7.7,.5,65,'metal');
    for (const t of [-1,1]) block(P,ink,x,.65,t*30,7,1.3,6);
  }
  block(P,dark,0,25,-10,w-21,8,5);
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
function tower(P) {
  block(P,steel,0,79,-1,64,150,49);
  block(P,ink,0,4,0,61,8,47,'rubber',true);
  for (const s of [-1,1]) {
    block(P,wood,31.5*s,79,0,3,152,52,'walnut');
    block(P,nickel,29.5*s,80,24,1,149,2,'aluminium');
    for (const y of [39,140]) {
      for (const d of [-6,6]) block(P,ink,s*27.5,y+d,26,2,2,5,'metal',true);
      block(P,steel,s*27.5,y,28,1.7,13.7,1.7,'metal',true);
    }
  }
  block(P,dark,0,80,23,60,149,3);
}
function knob(P,q,px) {
  const { x,z,r } = q, turn = (q.max === q.min ? 0 : fraction(q) - .5)*4.85;
  part(P,'screw','rubber',dark,x,.16,z,[r*1.06,.08,r*1.06]);
  part(P,px*r > 17 ? 'fluted' : 'grip','rubber',ink,x,.18,z,r);
  part(P,'top','lacquer',q.colour,x,.18,z,r);
  if (r*px > 3) part(P,'index','enamel',ink,x,.18,z,r,0,turn);
}
const fraction = q => clip(q.up ? q.up(q.live ?? q.value)/100 : ((q.live ?? q.value)-q.min)/(q.max-q.min || 1));
function control(P,q,px) {
  const { x,z,r,colour } = q;
  if (q.kind === 'knob') return knob(P,q,px);
  if (q.kind === 'switch') {
    const on = q.read ? q.read() : q.value;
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
  part(P,'cap','ivorySubstitute',colour,x,.51,u,1);
  pad(P,ink,x,1.03,u,1.31,.135);
  for (const s of [-1,1]) pad(P,ivory,x,1.26,u+.98*s,1.16,.065);
}
function meter(P,b,px) {
  const { x,z,w,h } = b, v = clip(b.hot());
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
  for (const q of p.words) word(...q);
  for (const q of p.controls) {
    const { x,z,r,kind } = q;
    if (q.strip) continue;
    if (kind === 'slider') {
      for (const db of [0,-1,-2,-3,-4,-5,-6,-8,-10,-12,-15,-20,-25,-30,-40,-60]) {
        const u = z + (.5 - q.up(100*10**(db/20))/100)*q.travel;
        const long = db%5 === 0 || db === -3;
        a.rect(x-.66,u,long ? .72 : .4,.055,.195);
        if (long && x) word(db,x-1.34,u,.31,.56);
      }
      continue;
    }
    if (kind === 'knob') for (let j = -5; j <= 5; j++) {
      const t = .485*j, u = Math.sin(t)*r, v = -Math.cos(t)*r;
      a.line(x+u*1.05,z+v*1.05,x+u*1.24,z+v*1.24,.044*r+.015,.195);
    }
    if (q.bare) continue;
    const h = Math.min(r*.58, p.cabinet === 'desk' ? .5 : 1);
    word(q.legend || q.label,x+(q.side ? .66 : 0),z+(q.side ? 0 : r*1.5),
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
let current;
function make(p) {
  const machine = p.cabinet === 'machine', seq = !machine && p.cabinet !== 'desk', w = p.wide;
  const lies = { ...p.pose, wide:w, controls:p.controls };
  for (const q of p.controls) {
    q.colour = paint(q.cap,ivory);
    q.off = q.colour.map(v => .12 + v*.45);
  }
  const names = p.controls.filter(q => q.strip);
  const type = 'type' + JSON.stringify([p.words,p.controls.map(q =>
    [q.x,q.z,q.r,q.legend || q.label,q.kind])]);
  function draw(P,{ px = 5 } = {}) {
    if (seq) sequencer(P); else if (machine) tower(P); else frame(P,w);
    P.in(p.pose, () => {
      if (!machine && !seq) block(P,ink,0,-.65,1,w-4,1.4,66.4);
      for (const [x,z,width,d,c] of p.plates) block(P,paint(c),x,.08,z,width,.16,d);
      if (machine) {
        for (const z of [-71,-33,-13,9,32,57,70]) for (const x of [-25.6,25.6]) bolt(P,x,z,.48);
        for (let i = -21; i <= 21; i++) pad(P,ink,i*1.08,.2,64,.55,9);
        block(P,ink,0,.7,-49,49,1.4,26,'rubber',true);
        pad(P,[.006,.032,.028],0,1.42,-49,46,23);
        if (p.trace) {
          current = p.grid;
          P.part(p.grid.id,'lacquer',[.014,.16,.095],{ y:1.46,z:-49,glow:.14 });
          current = p.trace;
          P.part(p.trace.id,'lacquer',mint,{ y:1.48,z:-49,glow:.93 });
        }
      } else if (!seq) {
        for (let x = 12; x < w/2-2; x+=4) for (const s of [-1,1]) {
          for (const z of [-31.44,33.75]) bolt(P,s*x,z);
          if (p.strips.some(t => t.x === x*s)) continue;
          block(P,steel,x*s,.08,1,3.91,.16,66);
          for (const z of [-22,20]) for (let i = -5; i <= 5; ++i)
            pad(P,ink,x*s,.195,z+i*.67,2.7,.29);
        }
      }
      if (px > (machine ? 1 : 4)) {
        current = { id:type, mesh:() => lettering(p) };
        P.part(type,'enamel',ivory);
        if (names.length) {
          current = { id:'names'+type, mesh:() => {
            const a = A.print();
            for (const q of names) {
              if (q.width) a.word(q.legend.toUpperCase(),q.x,q.z+.46,1,.71,'guide',q.width-.8);
              else a.word(q.legend,q.x,q.z+.22,.48,.44,'guide',3.18);
            }
            return a;
          } };
          P.part(current.id,'enamel',ink);
        }
      }
      const owner = P.own;
      for (const [i,q] of p.controls.entries()) {
        // One copy of the spindle in the batch, instanced for every dial.
        if (owner && q.kind === 'knob')
          P.own = { kind:'console.knob', one:owner.id*10000+i, id:owner.id };
        control(P,q,px);
        P.own = owner;
      }
      for (const q of p.lamps) {
        const on = clip(q.hot());
        part(P,'screw','lacquer',on > .05 ? q.c : dark,q.x,.25,q.z,q.r,on);
      }
      for (const q of p.bars) if (!q.bridge) meter(P,q,px);
    });
    if (!machine && !seq) P.in({ y:94,z:-33,roll:1.29 }, () => {
      block(P,ink,0,-1,0,w-4,2.2,20);
      for (const b of p.bars) if (b.bridge) {
        meter(P,b,px);
        if (!b.needle) for (let i = 0; i <= 8; i++)
          pad(P,nickel,b.x-1.18,.18,6.5-i*13/8,i%2 ? .37 : .72,.08);
      }
      if (px > 3) {
        current = { id:'scale'+p.bars.map(b => b.number).join(), mesh:() => scale(p) };
        P.part(current.id,'enamel',ivory);
      }
      for (const s of [-1,1]) block(P,steel,s*10,.12,0,.19,.28,19);
    });
    current = null;
  }
  return { lies, draw, size:seq ? [74,50,106] : [w,machine ? 52 : 90,machine ? 155 : 106] };
}
W.S88ConsoleLook = { shapes, make, more: (K,name) => name === current?.id && Object.assign(current.mesh(),{ transient:true }) };
})(window);
