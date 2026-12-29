// SPL labs share four front settings, Mix, five routing fields and banks
// of permanent parts. Read the same sheet and plot as the Devices dock.
(function (W) {
'use strict';
const D = W.S88RoomDesk, M = W.S88;
const letter = i => String.fromCharCode(65+i);
const fields = new Map();
// The apparatus above the patch panel, in plate coordinates. The deck is
// 14 cm below the origin. Parts can reach 18 cm above it and 8 cm forward.
function apparatus(kind,values) {
  const fixed = [], live = [];
  const steel = '#747e82', dark = '#262e31', black = '#121619', rim = '#ced2cb';
  const copper = '#b77845', gold = D.gold, mint = D.green, red = D.red;
  const level = k => values[k]/100;
  const part = (shape,mat,c,x,z,y,size,turn = 0,glow = 0) => {
    const q = { shape,mat,c,x,z,y,size,turn,glow };
    (typeof x === 'function' || typeof z === 'function' ||
      typeof turn === 'function' || typeof glow === 'function' ? live : fixed).push(q);
  };
  const box = (x,z,w,h,d,c,y = -d/2) =>
    part('rim','metal',c,x,z,y,[w,d,h]);
  const strip = (x,z,w,h,c,y = .3,angle = 0,glow = 0) =>
    part('tile','enamel',c,x,z,y,[w,1,h],angle,glow);
  const wheel = (x,z,r,c,y,depth = 1) =>
    part('screw','metal',c,x,z,y,[r,depth/.55,r]);
  const foot = (x,w,h,c) => box(x,14-h/2,w,h,30,c);
  const glow = v => .08+v*(.45+.5*level(0));
  const ring = (x,z,r,n,c,y,speed) => {
    for (let j=0;j<n;j++) {
      const a = j*2*Math.PI/n;
      const angle = t => a+t*speed;
      strip(t=>x+r*Math.sin(angle(t)),t=>z-r*Math.cos(angle(t)),
        r*.13,r*.46,c,y,angle,glow);
    }
  };
  let rate = () => .7+level(0)*4;
  switch (kind) {
    case 'delay':
      // Exposed tape packs, three-spoke flanges and a capstan either
      // side of the record head. Time sets the tape speed.
      foot(0,38,18,steel);
      for (const s of [-1,1]) {
        const x = 15*s;
        wheel(x,-3,14,dark,-9,10);
        wheel(x,-3,13.6,rim,1);
        wheel(x,-3,12.7,copper,2);
        wheel(x,-3,11.6,black,3);
        ring(x,-3,7.8,3,rim,4.2,1);
        wheel(x,-3,4.7,steel,4);
        wheel(x,-3,1.6,rim,5);
        strip(12*s,9,15,.55,copper,3.8,-s*.42);
        wheel(6*s,11,2,black,1,3);
        wheel(6*s,11,1,rim,4);
      }
      box(0,11,7,6,5,steel,2);
      strip(0,11,4,.9,red,4.6,0,v=>v*level(1));
      rate = () => 6-5.6*level(0);
      break;
    case 'space':
      // A spring tank floats between two heavy end transducers.
      for (const s of [-1,1]) {
        foot(s*27,8,23,steel);
        box(s*24,3,4,18,8,copper,0);
      }
      for (const row of [-1,0,1]) {
        const z = 3+row*5;
        strip(0,z,46,.42,dark);
        for (let j=-15;j<=15;j++) {
          const flex = v => v*Math.cos(j*.1)*(1+level(1));
          strip(j*1.42,(t,v)=>z+flex(v)*Math.sin(t+j*.4+row),
            .58,4.1,row ? rim : gold,1,.36,glow);
        }
      }
      rate = () => 11-8*level(0);
      break;
    case 'drive':
      // Four sockets with glass envelopes, heater and anode collars.
      for (let j=0;j<4;j++) {
        const x = (j-1.5)*14, h = j===1 || j===2 ? 26 : 18;
        foot(x,12,6,black);
        part('bottle','glass','#ffdfae',x,9,-6,[5.6,h,5.6]);
        for (const z of [7,12-h]) box(x,z,8,2,8,steel,-6);
        for (const s of [-1,1])
          strip(x+s*1.7,9-h/2,1.7,h-7,gold,-2,0,
            v=>.08+v*(.3+level(0))*(values[9+j*7] ? 1 : .32));
      }
      break;
    case 'filter':
      for (let j=0;j<11;j++) {
        const x = (j-5)*5.4, h = 30-3*Math.abs(j-5);
        foot(x,5,h,steel);
        strip(x,15-h/2,3.7,h-4,black);
        const sweep = t => 2+6*level(0)+2*Math.sin(t);
        strip(x,(t,v)=>10-v*(h-6)/(1+Math.exp(j-sweep(t))),
          3.5,1.8,mint,.45,0,glow);
      }
      break;
    case 'dynamics':
      foot(0,44,29,dark);
      box(0,-.5,41,26,2,rim,1);
      box(0,-.5,39,24,2,black,2);
      strip(0,-.5,37,22,'#ffdc96',3.1,0,.23);
      for (let i=-15;i<=15;i++) {
        const a = i*.064;
        strip(17*Math.sin(a),9-17*Math.cos(a),.31,i%5 ? 1.4 : 3,
          i>9 ? red : black,3.25,a);
      }
      const needle = (t,v) => -1+Math.min(2,v*(2.8-level(0)));
      strip((t,v)=>9*Math.sin(needle(t,v)),(t,v)=>9-9*Math.cos(needle(t,v)),
        .53,18,black,3.4,needle);
      wheel(0,9,3.2,black,3.5);
      break;
    case 'eq':
      // Two banks of analyzer bars, split at the center.
      for (const s of [-1,1]) foot(15*s,29,22,steel);
      for (let i=0;i<8;i++) {
        const x = 7.2*(i-3.5), k = 9+10*i;
        strip(x,3,6.4,19,black);
        for (let j=0;j<8;j++)
          strip(x,10-j*2,5.4,1.45,j>5 ? gold : mint,.5,0,
            v=>j<v*(4+4*level(1))+(values[k] ? 3*level(k+3) : 0) ? .92 : .03);
      }
      break;
    case 'modulation':
      // Twin phase dials, counter-rotating through the stereo spread.
      for (const s of [-1,1]) {
        const x = 12*s;
        foot(x,21,13,steel);
        wheel(x,1,11.9,black,-17,18);
        wheel(x,1,10.5,steel,1);
        wheel(x,1,9.6,dark,2);
        ring(x,1,7,12,s<0 ? mint : gold,3.2,s);
        wheel(x,1,3.7,rim,3);
      }
      rate = () => .13*50**level(0);
      break;
    case 'pitch':
      foot(0,22,19,dark);
      wheel(0,-1,16,steel,-19,20);
      wheel(0,-1,14.5,black,1);
      wheel(0,-1,13,copper,2);
      ring(0,-1,9,6,D.milk,3.2,1);
      wheel(0,-1,5,rim,3);
      wheel(0,-1,2,dark,4);
      rate = () => 3*4**(level(0)-.5);
      break;
    case 'beat':
      // A cam bank on two ascending rails. Grid controls the chase.
      for (let i=0;i<8;i++) {
        const x = (i-3.5)*7.4, h = 14+4*(i%4);
        foot(x,7.1,h,dark);
        box(x,17-h,6,4,2,steel,1);
        strip(x,17-h,4.6,2,i%4 ? gold : red,2.1,0,
          (v,t)=>v && Math.floor(t)%8===i ? 1 : .04);
        for (let j=0;j<3;j++) strip(x,6+2*j,4.5,.55,rim);
      }
      rate = bpm => bpm/60*2**Math.round(level(0)*4);
  }
  return { fixed,live,rate };
}
function panel(song, lab) {
  const p = D.board('machine',66,{ y:80,z:17,roll:Math.PI/2 });
  p.plate(0,-35,58,15.8,'#262c31');
  p.plate(0,-23,58,7.8,'#343c40');
  p.plate(0,-14,58,9.8,'#5b6468');
  p.plate(0,-5,58,7.8,'#272e32');
  p.plate(0,3,58,7.8,'#485257');
  if (!lab) return p;
  let { x } = lab;
  const { args,name } = lab, F = W.S88FxFace;
  if (!fields.has(x.type)) fields.set(x.type,F.sheetOf(x,song));
  const sheet = fields.get(x.type), { count,stride,mix,sources,kind } = sheet.lab;
  const values = sheet.params.map((q,k) => x.p[k] ?? q.def);
  const ctx = { sheet, x:() => x, full:() => values, host:{ song:() => song } };
  const field = k => W.S88Labs.field(ctx,k);
  const value = (k,v) => F.valueOf(field(k),v ?? values[k],String);
  const face = { sheet,p:ctx.full,value,selected:() => 0,rows:() => M.rowsOf(x),
    bpm:() => song.bpm,bar:() => song.meter?.[0] || 4 };
  const address = args.t == null ? args.g < 0 ? 'master' : 'bus'+args.g :
    args.pad == null ? String(args.t) : 'pad'+args.t+'.'+args.pad;
  const hot = () => D.level(address);
  const active = () => p.controls[0].live ?? p.controls[0].value;
  p.word(sheet.name,0,-24,2.6,30);
  p.word(name+'  /  '+(args.slot+1),0,-21,1.25,32);
  p.button(-24,-24,1.74,D.green,W.S88L10n.t('desk-power'),'insert.bypass',args,x.on !== 0);
  p.bars.push({ x:26,z:-35,w:1.45,h:12,hot });
  const chosen = () => args.t != null ? +(args.t === W.S88C.ctx().t)
    : +(args.g === W.S88App.U.mix.sel?.g);
  p.lamps.push({ x:24,z:-23,r:1.2,c:[1,.52,.08],hot:chosen });
  function dial(k,cx,z,r,cap,part = '',span = 10) {
    const f = field(k), legend = f.label || f.id;
    p.knob(cx,z,r,cap,part+legend,'insert.param',{ ...args,k },values[k],f.def,
      { legend,part,span,format:v => value(k,v),step:.0001 });
  }
  for (let i=0;i<4;i++) dial(i,(i-2)*11,-15,2.65,D.colours[i]);
  p.knob(22,-15,2.65,D.milk,W.S88L10n.t('desk-mix'),'insert.mix',args,x.mix,mix,
    { unit:'%',step:1 });
  // The same four miniature plots as the editor's recall cards.
  const matches = a => x.mix === a.mix && a.p.every((v,k) => v === (x.p[k] ?? sheet.params[k].def))
    && a.labClock.every((v,i) => v === (x.labClock?.[i] || 0))
    && (!a.rows || M.rowsOf(x).every((v,i) => v === (a.rows[i] || '')));
  sheet.presets.slice(0,4).forEach((preset,j) => {
    const next = sheet.params.map(q => preset.values[q.k] ?? q.def);
    const recall = { ...args,type:x.type,p:next,mix:preset.mix,
      labClock:preset.labClock || [0,0,0,0],...(kind==='beat' && { rows:preset.rows || [] }) };
    const icon = W.S88Labs.shape({ ...face,small:true,p:()=>next,
      mix:()=>preset.mix,rows:()=>M.rowsOf(recall) }).look(128,48).html;
    p.button((j-1.5)*14,-6,2,D.gold,preset.name,'insert.lab',recall,matches(recall),
      { span:13,action:true,icon });
  });
  for (let i=0;i<5;i++) dial(i+4,(i-2)*11,2,1.8,D.gold);
  const across = Math.min(count,8), groups = Math.ceil(count/across);
  const gap = 52/groups, dy = (gap-3)/stride, width = 57/across;
  for (let i=0;i<count;i++) {
    const cx = ((i%across+.5)/across-.5)*57, k = 9+i*stride;
    const z = gap*Math.floor(i/across)+8.65;
    p.plate(cx,z+gap/2-1.5,width-.24,gap-.3,i%2 ? '#444e53' : '#394449');
    p.word(letter(i),cx-1,z,1.25,2);
    p.lamps.push({ x:cx+1,z,r:.66,c:[.11,1,.48],
      hot:() => active() && values[k] ? .13+.87*hot() : 0 });
    for (let j=0;j<stride;j++)
      dial(k+j,cx,z+(j+.4)*dy,Math.min(dy*.268,2),
        j ? D.colours[(j-1)%D.colours.length] : D.milk,letter(i)+' ',width-.6);
  }
  p.chips = Array.from({ length:4 },(_,i) => {
    const cx = (i-1.5)*14.4, k = sources+i*3;
    p.plate(cx,66.1,14.1,13.8,'#363e43');
    p.word('LFO '+(i+1),cx,60.7,1.05,9);
    for (let j=0;j<3;j++) dial(k+j,cx+4.6*(j-1),69.55,1.25,D.colours[j],'',4.3);
    return { cx,k,phase:0 };
  });
  // One channel reading drives the whole head. The retained parts keep
  // their last position through silence. No frame timer of our own.
  p.head = apparatus(kind,values);
  let last, turn = 0, revision = 0;
  p.tick = (secs,still) => {
    const v = still || !active() ? 0 : hot();
    const dt = v && last != null ? Math.min(.08,Math.max(0,secs-last)) : 0;
    last = v ? secs : null;
    if (dt || p.level !== v) revision++;
    p.level = v;
    turn += dt*p.head.rate(song.bpm);
    p.turn = turn;
    for (const chip of p.chips) {
      const l = chip.wave;
      if (dt) chip.phase = l.mode===4 ? secs*song.bpm/60%1*60/song.bpm*l.hz%1
        : (chip.phase+dt*l.hz)%1;
    }
    return revision;
  };
  for (const q of p.controls) {
    const half = Math.max(2.23,q.r*1.24);
    q.hit = q.icon ? [5.9,2.32] : [half,half];
  }
  D.paths(p);
  let html, waves;
  function plot() {
    for (const [i,chip] of p.chips.entries())
      chip.wave = W.S88Labs.oscillator(values,chip.k,x.labClock?.[i] || 0,song.bpm);
    const next = W.S88Labs.shape(face).look(460,230,'').html;
    const shapes = p.chips.map(q => q.wave.shape).join();
    if (html === next && waves === shapes) return;
    html = next; waves = shapes;
    for (const side of [p.trace,p.grid]) side?.update();
  }
  plot();
  function glass(grid) {
    const draw = () => {
      const a = W.S88SynthParts.print();
      phosphor(a,html,grid,0,-35,46,12,.39);
      if (!grid) for (const { cx,wave } of p.chips) {
        // Use the editor chip's actual 36 by 18 path at panel scale.
        const d = W.S88ModBar.wave({ ...wave,phase:0 });
        const X = x => cx+(x-18)*6/17, Z = z => 64.5+(z-9)*1.7/7;
        for (const pts of W.S88Display.strokes(d))
          for (let j=2;j<pts.length;j+=2)
            a.line(X(pts[j-2]),Z(pts[j-1]),X(pts[j]),Z(pts[j+1]),.18,.39);
      }
      return a;
    };
    return {
      id:(grid ? 'grid' : 'glass')+lab.insert,
      update() { if (this.buffer?.write) this.buffer.write(draw().v); },
      attach(buffer) {
        if (!buffer?.write) return;
        this.buffer = buffer;
        if (buffer.face && buffer.face !== this) this.update();
        buffer.face = this;
      },
      mesh() {
        const a = draw(), used = a.v.length/8;
        while (a.i.length < 1280*6) a.rect(0,0,0,0,.39);
        return Object.assign(a,{ strokes:true,used });
      }
    };
  }
  p.trace = glass(false);
  p.grid = glass(true);
  p.refresh = (s,fx) => {
    let redraw = fx !== x || song.bpm !== s.bpm || song.meter !== s.meter;
    song = s; x = fx;
    for (const q of p.controls) {
      const { k } = q.args;
      if (k != null) {
        q.value = fx.p[k] ?? q.def;
        const v = q.live ?? q.value;
        if (values[k] !== v) { values[k] = v; redraw = true; }
      } else if (q.action) q.value = +matches(q.args);
      else q.value = q.command === 'insert.mix' ? fx.mix : +(fx.on !== 0);
    }
    if (redraw) { revision++; plot(); }
  };
  return p;
}
// Straight strokes, lamps, text and cells of the lab's vector plot. The
// graticule sits a little behind the glowing lines in the recessed window.
function phosphor(a,html,grid,cx,cz,w,h,height,small = false) {
  const X = v => cx+w*(v/(small ? 128 : 460)-.5);
  const Z = v => cz+h*(v/(small ? 48 : 230)-.5);
  for (const [,tag,attrs,text] of html.matchAll(/<(path|circle|rect|text)\b([^>]*)>([^<]*)/g)) {
    const q = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)));
    if ((Number(q.opacity) < .5) !== grid) continue;
    const weight = small ? .13 : grid ? .105 : q.class?.includes('fs-out') ? .27 : .16;
    if (!small && tag === 'text') a.word(text,X(q.x),Z(q.y),.75,height,'guide',7);
    if (tag === 'rect') a.rect(X(+q.x+q.width/2),Z(+q.y+q.height/2),
      X(q.width)-X(0),Z(q.height)-Z(0),height);
    if (tag === 'circle') for (let i = 0; i < 24; ++i) {
      const point = j => [X(+q.cx+q.r*Math.sin(j*Math.PI/12)),Z(+q.cy+q.r*Math.cos(j*Math.PI/12))];
      a.line(...point(i),...point(i+1),.11,height);
    }
    if (tag !== 'path') continue;
    let x = 0, y = 0;
    for (const [,op,u,v] of q.d.matchAll(/([MLHhVv])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g)) {
      const nx = op === 'h' ? x+(+u) : /[vV]/.test(op) ? x : +u;
      const ny = op === 'v' ? y+(+u) : op === 'V' ? +u : v == null ? y : +v;
      if (op !== 'M') a.line(X(x),Z(y),X(nx),Z(ny),weight,height);
      x = nx; y = ny;
    }
  }
}
function icon(a,q) {
  phosphor(a,q.icon,false,q.x,q.z,9.6,3.3,.81,true);
}
W.S88RoomMachine = { panel,icon };
})(window);
