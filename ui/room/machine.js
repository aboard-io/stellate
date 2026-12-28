// SPL labs share four front settings, Mix, five routing fields and banks
// of permanent parts. Read the same sheet and plot as the Devices dock.
(function (W) {
'use strict';
const D = W.S88RoomDesk, M = W.S88;
const letter = i => String.fromCharCode(65+i);
const fields = new Map();
function panel(song, lab) {
  const p = D.board('machine',66,{ y:80,z:21.55,roll:Math.PI/2 });
  for (const [z,h,c] of [[-53,40,'#414b4e'],[-22,21,'#647075'],[-6,10,'#41484b'],
    [28,57,'#555d60'],[65,16,'#3c4347']]) p.plate(0,z,57.7,h-.24,c);
  if (!lab) {
    p.word('NO INSERT',0,-22,2,29);
    return p;
  }
  let { x } = lab;
  const { args,name } = lab, F = W.S88FxFace;
  if (!fields.has(x.type)) fields.set(x.type,F.sheetOf(x,song));
  const sheet = fields.get(x.type), { count,stride,mix } = sheet.lab;
  const full = () => sheet.params.map((q,k) => x.p[k] ?? q.def);
  const values = full(), ctx = { sheet, x:() => x, full:() => values, host:{ song:() => song } };
  const field = k => W.S88Labs.field(ctx,k);
  const value = (k,v) => F.valueOf(field(k),v ?? values[k],String);
  const face = { sheet,p:ctx.full,value,selected:() => 0,rows:() => M.rowsOf(x),
    bpm:() => song.bpm,bar:() => song.meter?.[0] || 4 };
  const plot = () => W.S88Labs.shape(face).look(460,230,'').html;
  let html = plot();
  const glass = grid => ({
    id:(grid ? 'grid' : 'glass') + lab.insert,
    attach(buffer) {
      if (!buffer?.write) return;
      if (buffer.face && buffer.face !== this) buffer.write(phosphor(html,grid).v);
      buffer.face = this;
      this.buffer = buffer;
    },
    mesh() {
      const a = phosphor(html,grid);
      // Four corners per stroke. Spare strokes have zero area.
      const used = a.v.length/8;
      while (a.i.length < 1024*6) a.rect(0,0,0,0,0);
      return Object.assign(a,{ strokes:true,used });
    }
  });
  p.trace = glass(false);
  p.grid = glass(true);
  const hot = () => D.level(args.t == null ? args.g < 0 ? 'master' : 'bus'+args.g :
    args.pad == null ? String(args.t) : 'pad'+args.t+'.'+args.pad);
  p.word(sheet.name,0,-68,2.6,28);
  p.word(name + '  /  ' + (args.slot+1),0,-64,1,27);
  p.button(-21,-67,2,D.green,'On','insert.bypass',args,x.on !== 0);
  p.bars.push({ x:26,z:-49,w:1.4,h:23,hot });
  const chosen = () => args.t != null ? +(args.t === W.S88C.ctx().t)
    : +(args.g === W.S88App.U.mix.sel?.g);
  p.lamps.push({ x:20,z:-67,r:1,c:[1,.52,.08],hot:chosen });
  p.word(args.pad != null ? W.S88L10n.t('tree-pad') : args.g == null ? 'TRACK' : args.g < 0 ? 'MASTER' : 'BUS '+(args.g+1),20,-64,.8,6);
  function dial(k,cx,z,r,cap,part = '') {
    const f = field(k), legend = f.label || f.id;
    p.knob(cx,z,r,cap,part + legend,'insert.param',{ ...args,k },values[k],f.def,
      { legend,part,span:part ? 4.35 : r*3.1,format:v => value(k,v),step:.0001 });
  }
  for (let i = 0; i < 4; ++i) dial(i,(i-2)*10.4,-24,3.32,D.colours[i]);
  p.knob(20.8,-24,3.32,D.milk,'Mix','insert.mix',args,x.mix,mix,{ unit:'%',step:1 });
  // The first four factory sounds, recalled as one edit by the lab itself.
  const matches = a => x.mix === a.mix && a.p.every((v,k) => v === (x.p[k] ?? sheet.params[k].def))
    && a.labClock.every((v,i) => v === (x.labClock?.[i] || 0))
    && (!a.rows || a.rows.length === x.rows?.length && a.rows.every((v,i) => v === x.rows[i]));
  sheet.presets.slice(0,4).forEach((preset,j) => {
    const next = sheet.params.map(q => preset.values[q.k] ?? q.def);
    const recall = { ...args,type:x.type,p:next,mix:preset.mix,
      labClock:preset.labClock || [0,0,0,0],...(x.rows && { rows:preset.rows || [] }) };
    const on = matches(recall);
    p.button((j-1.5)*12,-16.75,1.06,D.gold,preset.name,'insert.lab',recall,on,
      { span:10.5, action:true });
  });
  for (let i = 0; i < 5; ++i) dial(i+4,(i-2)*10.4,-7,2.1,D.gold);
  const across = Math.min(count,8), groups = Math.ceil(count/across);
  const gap = 56 / groups, dy = (gap-3)/stride;
  for (let i = 0; i < count; ++i) {
    const cx = ((i%across+.5)/across-.5)*50, k = 9+i*stride;
    const z = gap*Math.floor(i/across)+1.6;
    p.word(letter(i),cx-1.1,z,1.12,2);
    p.lamps.push({ x:cx+1,z,r:.67,c:[.11,1,.48],
      hot:() => (p.controls[0].live ?? p.controls[0].value) && values[k] ? .13+.87*hot() : 0 });
    for (let j = 0; j < stride; ++j)
      dial(k+j,cx,z+(j+.5)*dy,Math.min(dy*.25,1.65),
        j ? D.colours[(j-1)%D.colours.length] : D.milk,letter(i)+' ');
  }
  D.paths(p);
  p.refresh = (s,fx) => {
    const changed = fx !== x || song.bpm !== s.bpm || song.meter !== s.meter;
    song = s; x = fx;
    let redraw = changed;
    for (const q of p.controls) {
      const { k } = q.args;
      if (k != null) {
        q.value = fx.p[k] ?? q.def;
        const v = q.live ?? q.value;
        if (values[k] !== v) { values[k] = v; redraw = true; }
      } else if (q.action) {
        q.value = +matches(q.args);
      } else q.value = q.command === 'insert.mix' ? fx.mix : +(fx.on !== 0);
    }
    if (!redraw) return;
    const next = plot();
    if (html === next) return;
    html = next;
    for (const side of [p.trace,p.grid]) if (side.buffer?.write)
      side.buffer.write(phosphor(html,side === p.grid).v);
  };
  return p;
}
// Straight strokes, lamps, text and cells of the lab's vector plot. The
// graticule sits a little behind the glowing lines in the recessed window.
function phosphor(html, grid) {
  const a = W.S88SynthParts.print();
  const X = v => v/10-23, Z = v => v/10-11.5;
  for (const [,tag,attrs,text] of html.matchAll(/<(path|circle|rect|text)\b([^>]*)>([^<]*)/g)) {
    const q = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)));
    if ((Number(q.opacity) < .5) !== grid) continue;
    const weight = grid ? .105 : q.class?.includes('fs-out') ? .27 : .16;
    if (tag === 'text') a.word(text,X(q.x),Z(q.y),.85,.02,'guide',7);
    if (tag === 'rect') a.rect(X(+q.x+q.width/2),Z(+q.y+q.height/2),
      q.width/10,q.height/10,0);
    if (tag === 'circle') for (let i = 0; i < 24; ++i) {
      const point = j => [X(+q.cx+q.r*Math.sin(j*Math.PI/12)),Z(+q.cy+q.r*Math.cos(j*Math.PI/12))];
      a.line(...point(i),...point(i+1),.11,0);
    }
    if (tag !== 'path') continue;
    let x = 0, y = 0;
    for (const [,op,u,v] of q.d.matchAll(/([MLHhVv])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g)) {
      const nx = op === 'h' ? x+(+u) : /[vV]/.test(op) ? x : +u;
      const ny = op === 'v' ? y+(+u) : op === 'V' ? +u : v == null ? y : +v;
      if (op !== 'M') a.line(X(x),Z(y),X(nx),Z(ny),weight,0);
      x = nx; y = ny;
    }
  }
  return a;
}
W.S88RoomMachine = { panel };
})(window);
