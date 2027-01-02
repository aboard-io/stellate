// The synth thing supplies its own state, and owns the patch and the hand. Load synth-look-panel
// with the rack kit, synth-look-parts with the room. In a Table look use shapes: () => ({}),
// more: S88SynthLook.more. The stand asks synchronously for a named shape the first time it is seen.
// params are raw node.param values (as for rack.param), keys are MIDI notes, lamps are levels by id.
// near is a boolean or a continuous 0..1. Pass px (t.px) for automatic detail and type thresholds.
(function (root) {
'use strict';
const black = [.008,.009,.012], rubber = [.016,.017,.021], ivory = [.82,.78,.66], nickel = [.57,.59,.61];
const clip = x => Math.min(1, Math.max(0, x)), tau = Math.PI * 2;
const paint = (hex, fallback = rubber) => /^#[0-9a-f]{6}$/i.test(hex) ?
  [1,3,5].map(i => .005 + .6 * (parseInt(hex.slice(i,i+2),16)/255) ** 2.2) : fallback;
const pale = c => .21*c[0] + .72*c[1] + .07*c[2] > .2;
const read = (values, k) => values instanceof Map ? values.get(k) : values instanceof Set ? +values.has(k) : values?.[k];
const amount = (q, state) => {
  const value = read(state.params, q.param) ?? q.value ?? +!!q.active, d = q.dial;
  if (!d) return clip(value);
  const x = value*d.scale, lo = d.min, hi = d.max;
  let u = clip((x-lo)/(hi-lo || 1));
  if (d.curve === 'log' && lo > 0 && hi > lo) u = clip(Math.log(Math.max(x,lo)/lo)/Math.log(hi/lo));
  else if (d.curve === 'time' || d.curve === 'log') u **= .36;
  if (q.steps > 1) u = Math.round(u*(q.steps-1))/(q.steps-1);
  return u;
};
let current, serial = 0;
const more = (K, name) => current?.[name];
function make(rackId, patch) {
  if (patch?.cabinet) return root.S88ConsoleLook.make(patch);
  const p = patch?.plates ? patch : root.S88SynthPanel.panel(rackId, patch);
  const K = root.S88TableStand.K, A = root.S88SynthParts, parts = {}, spots = [], unique = 's' + (++serial) + '.';
  const lazy = (name, build) => {
    if (!(name in parts)) Object.defineProperty(parts, name, { enumerable: true, configurable: true, get() {
      const value = build(); Object.defineProperty(parts, name, { value, enumerable: true }); return value;
    } });
    return name;
  };
  const box = lazy('s.box', () => K.box(1,1,1,.065)), soft = lazy('s.soft', () => K.box(1,1,1,.14));
  const plate = lazy('s.plate', () => K.box(1,1,1,.005));
  const tile = lazy('s.tile', () => {
    const a = A.print(); a.rect(0,0,1,1,0); return a;
  });
  const turned = (name, profile, n = 24) => lazy('s.' + name, () => K.lathe(profile,n));
  lazy('s.skirt', () => K.join([K.box(.095,.022,.22,.006), K.at(0,.203,-.869)]));
  const screw = turned('screw', [[1,0],[.92,.33],[.72,.44],[0,.46]], 14);
  const foot = turned('foot', [[.9,0],[1,.14],[1,.45],[.85,.68],[.4,.68]], 16);
  const bezel = turned('bezel', [[1,0],[1,.21],[.9,.3],[.52,.3],[.48,.1]], 20);
  const nut = turned('nut', [[1,0],[1,.32],[.92,.45],[.6,.45],[.58,0]], 6);
  const led = turned('led', [[1,0],[1,.5],[.85,.85],[.6,1.04],[.2,1.15],[0,1.15]], 16);
  const boot = turned('boot', [[.64,.26],[.76,.46],[.76,2.48],[.61,2.7],[.53,3.6],[.38,4.1],[0,4.1]], 12);
  const disc = turned('disc', [[1,0],[0,0]], 12);
  const printedKeys = [], keys = p.keys, bed = keys && root.S88Keybed.lay(keys.low,keys.high);
  const scale = p.scale || (keys ? Math.min(.098, 2.25*bed.whites/(keys.w || bed.whites*22)) : p.w < 980 ? .044 : .055);
  const wide = p.w * scale, end = keys?.y ? keys.y - 6 : p.h, tall = end * scale;
  const wood = p.modular && wide > 38 || keys && wide > 60 || /wood|walnut/.test(p.plates[0][5]);
  const moulded = !wood && /moulded/.test(p.plates[0][5]), cheek = wood ? 1.55 : moulded ? .85 : .55;
  const side = wood ? 'walnut' : moulded ? 'rubber' : 'metal', sideColour = wood ? [.235,.097,.042] : paint(p.plates[0][4]);
  const angle = p.modular ? Math.min(1.28, .46 + tall*.013) : keys ? .47 : moulded ? .19 : .24;
  const sn = Math.sin(angle), cs = Math.cos(angle);
  const rail = Math.min(5.8,wide*.13), margin = keys && p.modular ? 3.2 : .65, length = tall + rail + margin;
  const lip = keys ? 5.65 : p.modular ? 4.6 : 3.25, shelf = keys ? 15.4 : p.modular ? 4.7 : .55;
  const width = wide + 2*cheek, depth = shelf + length*cs + (p.modular ? 6 : 1.6), rear = -depth/2, nose = depth/2;
  const footZ = nose-shelf, high = lip + length*sn, back = footZ-length*cs;
  const deck = { y: lip, z: footZ, roll: angle }, level = { y: lip, z: footZ };
  const X = x => x*scale-wide/2, Z = y => (y-end)*scale-margin;
  const point = (x,y,z,flat) => flat ? [x,lip+y,footZ+z] : [x,lip+y*cs-z*sn,footZ+y*sn+z*cs];
  const body = [], face = [], tray = [], detail = [], fine = [], active = [], sockets = new Map(), screens = [];
  const add = (list, name, mat, colour, o = {}) => list.push([name,mat,colour,o]);
  const block = (list, mat, col, x,y,z,w,h,d, round = false) => add(list, round ? soft : plate, mat,col,{ x,y,z,size:[w,h,d] });
  const cross = [[rear,.56],[rear,high-.15],[back,high],[footZ,lip],[nose,keys ? lip : lip-.15],[nose,.56]];
  const shell = lazy(unique+'shell', () => A.extrusion(wide,cross,.16));
  add(body,shell,'enamel',rubber);
  const edge = lazy(unique+'edge', () => A.extrusion(cheek,cross.map(([z,h]) => [z,h > 1 ? h+.26 : h]), Math.min(cheek*.32,.24)));
  for (const s of [-1,1]) {
    add(body,edge,side,sideColour,{ x:s*(wide+cheek)/2 });
    for (const t of [-1,1]) add(body,foot,'rubber',black,{x:s*(wide/2-1.25),z:t*(depth/2-1.55)});
  }
  block(face,'metal',[.063,.066,.074],0,-.11,-length/2,wide,.28,length);
  const panels = [];
  for (const [x,y,w,h,c,finish] of p.plates) {
    if (y >= end || w <= 0) continue;
    const d = Math.min(end-y,h)*scale, colour = paint(c), cx = X(x+w/2), z = Z(y)+d/2;
    const mat = /wood|walnut/.test(finish) ? 'walnut' : /brushed|grain/.test(finish) ? 'aluminium' : finish === 'cloth' ? 'felt' : 'enamel';
    const ht = .085 + panels.length*(p.modular ? 0 : .008);
    block(face,mat,colour,cx,ht-.07,z,w*scale,.14,d);
    panels.push({ cx,z,colour,w:w*scale,d });
  }
  const ink = (x,z) => {
    const base = panels.findLast(a => Math.abs(a.cx-x)<a.w/2 && Math.abs(a.z-z)<a.d/2);
    return base && pale(base.colour) ? black : ivory;
  };
  // A flush speaker at the end of the vent rail. Mesh runs behind a rolled rim.
  const radius = rail*.415, sx = wide/2-rail*.71, sz = -length+rail*.5;
  add(face,bezel,'metal',nickel,{x:sx,y:.05,z:sz,size:[radius,.43,radius]});
  add(face,disc,'felt',black,{x:sx,y:.19,z:sz,size:radius*.91});
  block(face,'rubber',black,-rail*.11,.048,sz,wide*.42,.08,rail*.48);
  const screws = [];
  for (const s of [-1,1]) for (const z of [-length+.4,-.32]) screws.push([s*(wide/2-.43),z]);
  for (const [x,z] of screws) {
    add(detail,screw,'springSteel',null,{x,y:.04,z,size:.235});
    add(detail,tile,'rubber',black,{x,y:.15,z,turn:x*.52+z,size:[.28,1,.05]});
  }
  const vents = lazy(unique+'vents', () => {
    const a = A.print();
    for (let j = -9; j <= 9; ++j) {
      const z = radius*j/11, w = Math.sqrt((radius*.9)**2-z*z);
      a.line(sx-w,sz+z,sx+w,sz+z,.055,.205);
    }
    for (let x = -wide*.21; x < wide*.21; x += .39) a.line(x-rail*.11,sz-rail*.24,x-rail*.11,sz+rail*.24,.16,.103);
    return a;
  });
  add(detail,vents,'metal',[.18,.19,.2]);
  const hardware = [
    {kind:'jack',param:'in',X:-wide/2+1.55,Z:sz,R:.49},
    {kind:'jack',param:'out',X:-wide/2+3.1,Z:sz,R:.49,out:true},
    {kind:'lamp',param:'level',X:sx-radius-1.1,Z:sz,R:.21}
  ];
  const seen = new Map(), spot = (q, at, r) => {
    const n = seen.get(q.param) || 0; seen.set(q.param,n+1);
    const id = String(q.param) + (n ? ':' + n : '');
    spots.push({ id, kind:q.kind, at, r, param:q.param, ...(q.dial && {dial:q.dial, node:q.node, field:q.field}) });
    return id;
  };
  const controls = [...p.controls, ...hardware].map(q => {
    const x = q.X ?? X(q.x), flat = q.y >= end, z = q.Z ?? (flat ? (q.y-end)*scale : Z(q.y));
    const r = q.R || q.r*scale, model = A.profiles[q.model] ? q.model : 'knurl', cap = paint(q.cap,ivory);
    const h = q.R ? .10 : .16, top = q.kind === 'knob' ? A.top(model)*r : q.kind === 'jack' ? r*.56 : .38;
    const travel = q.kind === 'slider' ? Math.max(.4,((q.across ? q.width : q.height) || 90)*scale-2.35*r) : 0;
    const shift = travel ? (amount(q,{})-.5)*travel : 0;
    const id = spot(q,point(q.across ? x+shift : x,h+top,q.across ? z : z-shift,flat),r);
    const o = { ...q,x,z,r,h,flat,model,cap,id,travel,ink:ink(x,z) };
    if (q.kind === 'lamp') o.light = paint(q.cap,[1,.34,.07]);
    if (q.kind === 'jack') sockets.set(q.param,o);
    if (q.kind === 'knob') {
      for (const part of ['body','cap','mark']) {
        if (part === 'cap' && !A.profiles[model][3]) continue;
        lazy(model+part, () => A.grip(K,model,part,false));
        lazy(model+part+'Lite', () => A.grip(K,model,part,true));
      }
      o.index = paint(q.point, pale(cap) || model === 'ring' || model === 'dial' || model === 'tall' ? black : ivory);
    }
    return o;
  });
  const sloping = controls.filter(q => !q.flat);
  const keyShelf = controls.filter(q => q.flat);
  const routes = [];
  for (const [from,to,kind] of p.cables) {
    const a = sockets.get(from), b = sockets.get(to); if (!a || !b) continue;
    const colour = ({ a:[.50,.032,.024], c:[.84,.54,.12], t:[.06,.31,.43] })[kind] || [.18,.45,.41];
    for (const q of [a,b]) if (!q.plug) q.plug = colour;
    routes.push({ a,b,colour });
  }
  // Depart each boot along its axis. Resolve gravity into the two deck axes. The sleeve keeps
  // a long lead above the knobs even where the panel lies nearly flat.
  for (const colour of new Set(routes.map(q => q.colour.join()))) {
    const group = routes.filter(q => q.colour.join() === colour);
    for (const far of [false,true]) {
      const name = lazy(unique+'lead'+colour+far, () => K.join(...group.map(({a,b},j) => {
        const span = Math.hypot(a.x-b.x,a.z-b.z), sag = Math.min(8,span*.21, (shelf-Math.max(a.z,b.z))*.8);
        const count = far ? 8 : 32;
        const path = Array.from({length:count+1}, (_,i) => {
          const t = i/count, bow = 4*t*(1-t), u = t*t*(3-2*t);
          const height = 4*(a.r+(b.r-a.r)*u)+.16 + Math.min(1.4,span*.25)*Math.sin(Math.PI*t) + bow*(.32*(j%4)-Math.min(.58,sag*cs));
          const z = a.z+(b.z-a.z)*u+sag*sn*bow*bow;
          // Leave the travel of the sharps clear, even under the slackest low lead.
          const limit = keys ? (height*cs-3.28)/sn : z;
          return [a.x+(b.x-a.x)*u,height,Math.min(z,limit)];
        });
        return [K.tube(path,Math.min(.155,a.r*.34,b.r*.34),far ? 4 : 9)];
      })));
      add(far ? fine : detail,name,'cord',group[0].colour);
    }
  }
  const glow = [.18,.95,.72], hot = [1,.34,.07];
  for (const [x,y,w,d] of p.screens || (p.screen ? [p.screen] : [])) {
    const cx = X(x+w/2), z = Z(y+d/2);
    const W = w*scale*(p.drums ? 1 : .96), H = d*scale*(p.drums ? 1 : .91);
    block(face,'metal',[.12,.125,.13],cx,.20,z,W+.52,.26,H+.52);
    block(face,'rubber',black,cx,.31,z,W+.34,.27,H+.34);
    block(face,'enamel',[.006,.022,.023],cx,.43,z,W,.085,H);
    const id = spot({kind:'screen',param:'screen.'+screens.length},point(cx,.51,z),Math.min(W,H)/2);
    const tint = p.glass === 'scope' ? (p.arms ? hot : [.7,1,.18]) : p.steps ? hot : glow;
    const screen = { x:cx,z,w:W,h:H,id,tint };
    screens.push(screen);
    const grid = lazy(unique+id+'grid', () => {
      const a = A.print(), cols = p.steps || (p.arms || 5)*2, rows = Math.max(2,Math.round(H*cols/W));
      for (let i = 1; i < cols; ++i) {
        const x = cx + W*.92*(i/cols-.5);
        a.line(x,z-H*.43,x,z+H*.43,.041,.48);
      }
      for (let i = 1; i < rows; ++i) {
        const y = z + H*.86*(i/rows-.5);
        a.line(cx-W*.46,y,cx+W*.46,y,.041,.48);
      }
      return a;
    });
    add(detail,grid,'paper',tint.map(v=>v*.105));
  }
  if (keys) {
    const length = shelf-1.4, w = Math.min(wide-1.3,keys.w ? keys.w*scale : bed.whites*2.25);
    const left = Math.min(wide/2-w-.5,keys.x ? X(keys.x) : -w/2);
    block(tray,'rubber',black,left+w/2,.17,shelf/2,w+.52,.48,shelf-.4);
    block(tray,'redFelt',null,left+w/2,1.88,.35,w,.42,.33);
    for (const k of bed.keys) {
      const x = left + (k.x+k.w/2)*w, d = length*(k.black ? root.S88Keybed.LONG : 1), z = .55 + d/2;
      const h = k.black ? 1.13 : 1.42, y = k.black ? 2.36 : 1.09, colour = paint(k.black ? keys.black : keys.white,k.black ? black : ivory);
      spot({ kind:'key',param:k.n },point(x,y+h/2,z+d*.27,true),k.w*w*.46);
      const width = k.w*w-.074;
      active.push({ x,y,z,n:k.n,d,h,w:width,colour,black:k.black,pose:{x,y,z,roll:0,size:[width,h,d]} });
    }
  }
  const shelfInk = lazy(unique+'shelf', () => {
    const a = A.print();
    for (const q of keyShelf) if (q.text) {
      const offset = q.travel ? q.travel/2 : q.r;
      a.word(q.text,q.x,q.z+offset+.83,.43,.157,p.face,3.6*q.r);
    }
    return a;
  });
  for (const black of [false,true]) {
    const row = active.filter(k=>k.black===black);
    if (!row.length) continue;
    const name = lazy(unique+'keys'+black, () => {
      const a = A.print();
      for (const k of row) a.key(k);
      return a;
    });
    add(printedKeys,name,'enamel',row[0].colour);
  }
  // The silk is vector geometry at the panel surface. Keep the two inks and the two
  // distances separate, so unreadable lettering costs no vertices in the distant picture.
  const silk = [], lettering = [];
  for (const colour of [ivory,black]) {
    const mine = sloping.filter(q => (q.drum && q.pad ? black : q.ink) === colour);
    if (!mine.length && !p.words.length) continue;
    const ticks = lazy(unique+'ticks'+colour, () => {
      const a = A.print();
      for (const { x,z,r,h,kind,travel,across,steps } of mine) {
        if (kind === 'knob') {
          const n = steps > 1 && steps <= 16 ? steps-1 : 10;
          for (let i = 0; i <= n; ++i) {
            const t = (i/n-.5)*.75*tau, u = Math.sin(t)*r, v = -Math.cos(t)*r, k = i===0 || i===n || 2*i===n ? 1.34 : 1.23;
            a.line(x+u*1.08,z+v*1.08,x+u*k,z+v*k,.06*r,h-.008);
          }
        } else if (kind === 'slider' && !across) for (let i = -4; i <= 4; ++i)
          a.line(x-r*.85,z+travel*i/8,x+r*.85,z+travel*i/8,r*.071,h-.008);
      }
      for (const [x,y,b,c] of p.lines) if (y < end && c < end && ink(X(x),Z(y)) === colour)
        a.line(X(x),Z(y),X(b),Z(c),scale*1.25,.153);
      return a;
    });
    add(silk,ticks,'enamel',colour,{how:[0,0,-1]});
    const text = lazy(unique+'type'+colour, () => {
      const a = A.print();
      for (const [t,x,y,h,anchor,w,font] of p.words) if (y < end && ink(X(x),Z(y)) === colour)
        a.word(t,X(x),Z(y),h*scale,.154,font || p.face,(w || p.w)*scale,anchor);
      for (const q of mine) {
        if (!q.text || q.R || q.kind === 'lamp') continue;
        const { x,z,r,kind } = q;
        if (q.drum && q.pad) {
          const lines = q.text.split(' ');
          lines.forEach((t, i) => a.word(t, x, z+(5+(i-(lines.length-1)/2)*16)*scale,
            (p.face === 'square' ? 14 : p.face === 'din' ? 12 : 13)*scale, q.h+.55, p.face, r*2-6*scale));
          continue;
        }
        const offset = kind === 'slider' && !q.across ? q.travel/2+r*.87 : kind === 'knob' ? r*1.12 : kind === 'switch' ? r*.84 : r;
        const size = q.drum ? scale*(p.face === 'square' ? 14 : 13) : Math.min(scale*(p.modular ? 5.6 : 8.7), r*.58);
        const base = z+offset+size*1.2;
        if (base < -.05) a.word(q.text,x,base,size,.155,p.face,(q.width ? q.width*scale : r*3.2)*.91);
      }
      return a;
    });
    add(lettering,text,'enamel',colour,{how:[0,0,-1]});
  }
  // Colour runs of flat silhouettes, with the same centres, skirts, pointers and cut-outs.
  const picture = [];
  const runs = new Map();
  for (const q of sloping) {
    if (q.kind === 'lamp') continue;
    const c = q.kind === 'jack' || q.kind === 'knob' && ['tall','dial','ring'].includes(q.model) ? nickel : q.cap;
    if (!runs.has(c.join())) runs.set(c.join(),{c,list:[]});
    runs.get(c.join()).list.push(q);
  }
  const dark = lazy(unique+'dark', () => {
    const a = A.print();
    for (const q of sloping) {
      const {x,z,r,h} = q;
      if (q.kind === 'slider') {
        const dx = q.across ? q.travel/2 : 0, dz = q.across ? 0 : q.travel/2;
        a.line(x-dx,z-dz,x+dx,z+dz,r*.55,h);
      }
      else if (q.kind === 'jack') a.disc(x,z,r*.59,h+.08);
      else if (q.kind === 'switch' || q.kind === 'key') a.rect(x,z,r*2.12,q.pad && q.height ? q.height*scale : r*1.65,h);
      else a.disc(x,z,r*1.05,h);
    }
    return a;
  });
  add(picture,dark,'rubber',black);
  for (const {c,list} of runs.values()) {
    const name = lazy(unique+'print'+c, () => {
      const a = A.print();
      for (const q of list) {
        const {x,z,r,h,kind} = q;
        if (kind === 'knob' || kind === 'jack') a.disc(x,z,r*(kind==='jack' ? 1 : .79),h+.04);
        else if (kind !== 'slider') a.rect(x,z,r*1.8,q.pad && q.height ? q.height*scale*.95 : r*1.5,h+.04);
      }
      return a;
    });
    add(picture,name,'enamel',c);
  }
  const dials = controls.filter(q => q.kind === 'knob' || q.kind === 'slider');
  // The tube takes a normalised trace from the thing. Until it has readings, draw the settings:
  // a phase plot of the oscillator controls, the steps in the pattern, or a bank of meters.
  const pitches = p.steps && p.notes.filter(note=>note.s<16).map(note=>note.n);
  const low = pitches?.length ? Math.min(...pitches) : 0;
  const span = pitches?.length ? Math.max(...pitches)-low : 1;
  const inputs = Object.fromEntries(dials.filter(q=>q.node).map(q=>[q.node.split('.i_').pop(),q]));
  const get = (state,name,def) => inputs[name] ? amount(inputs[name],state) : def;
  function display(P,state,q,far) {
    if (state.live) return; // (the thing has put the real picture on this glass)
    const {x,z,w,h,id,tint} = q, values = read(state.lamps,id);
    const line = (x1,z1,x2,z2,thick) => {
      const dx=x2-x1, dz=z2-z1;
      P.part(tile,'lamp',tint,{x:(x1+x2)/2,z:(z1+z2)/2,y:.49,turn:Math.atan2(dz,dx),
        size:[Math.hypot(dx,dz)+thick*.55,1,thick],glow:.8});
    };
    if (p.steps && !values) {
      const n = p.steps, step = .92*w/n, peg = p.low != null;
      for (const note of state.notes || p.notes) {
        const i = peg ? note.n-p.low : note.s;
        if (i < 0 || i >= n || note.s >= 16) continue;
        const row = peg ? note.s : span ? 15 - 15*(note.n-low)/span : 7.5;
        const X = x + (i-(n-1)/2)*step, Z = z + h*.8*(row-7.5)/16;
        const length = step*(note.a ? .9 : .61);
        line(X-length/2,Z,X+length/2,Z,h*(far ? .08 : .034));
      }
    } else if (p.glass === 'scope' || p.glass === 'tube' || values) {
      const count = values ? 1 : p.arms || 1, n = values ? Math.min(96,values.length-1) : far ? 10 : count>1 ? 38 : 80;
      const ux = get(state,'mix1',get(state,'vol1',.8)), uy = get(state,'mix2',get(state,'vol2',.6));
      const pitch = 1+Math.round(get(state,'octave2',.34)*3), phase = get(state,'freq2',get(state,'tune',.5));
      for (let j = 0; j < count; ++j) {
        const cx = x + (j-(count-1)/2)*.93*w/count, radius = Math.min(h*.37,w*.4/count);
        let prevX,prevZ;
        for (let i = 0; i <= n && n>0; ++i) {
          const u=i/n, a=tau*u, sample=values?.[Math.round(u*(values.length-1))];
          let X,Z;
          if (sample != null) {
            X=x+w*.9*((sample[0] ?? u)-.5); Z=z+h*.8*(.5-(sample[1] ?? sample));
          } else if (p.glass === 'scope') {
            X=cx+radius*ux*Math.sin(a);
            Z=z+radius*uy*Math.sin(pitch*a+phase*Math.PI+j*.54);
          } else {
            const f = u*(dials.length-1), k = Math.floor(f), b = f-k;
            X=x+w*.9*(u-.5);
            Z=z+h*.73*(.5-(1-b)*amount(dials[k],state)-b*amount(dials[Math.ceil(f)],state));
          }
          if (i) line(prevX,prevZ,X,Z,far ? h*.047 : Math.min(h*.013,.16));
          prevX=X; prevZ=Z;
        }
      }
    } else {
      const n = Math.min(far ? 12 : 32,dials.length), step = .88*w/n;
      for (let i = 0; i < n; ++i) {
        const u = amount(dials[i],state), height = h*(.018+.75*u), X=x+step*(i-(n-1)/2);
        if (p.glass === 'window' && !far) {
          const rows = Math.max(1,Math.min(12,Math.round(.78*h/step)));
          for (let j=0; j<=Math.round(u*(rows-1)); ++j) P.part(disc,'lamp',tint,{
            x:X,y:.49,z:z+.38*h-(j+.5)*h*.76/rows,size:Math.min(step*.27,h*.28/rows),glow:.58});
        } else P.part(tile,'lamp',tint,{ x:X,y:.49,z:z+.38*h-height/2,size:[step*.48,1,height],glow:.48 });
      }
    }
    if (!far) P.light(x,.6,z,h*.84,tint,.09);
  }
  function send(P,list) {
    for (const [name,mat,c,o] of list) {
      if (name.startsWith(unique) && !parts[name].i.length) continue;
      P.part(name,mat,c,o);
    }
  }
  function draw(P,state = {}, forceFar = false) {
    const px = state.px ?? (forceFar || state.near === false ? 1 : 24);
    const lod = forceFar || state.near === false ? 0 : typeof state.near === 'number' ? clip(state.near) : state.near === true ? 1 : clip((px-2)/5);
    const far = !lod, lite = px < 11;
    const owner = P.own, prev = current;
    current = parts;
    // TapeBatch instances by (kind, one). Give each spindle its own instance number;
    // keep the one-off metalwork together, not a copy of every panel in every synth.
    const group = owner && {kind:far ? 'synth.far' : 'synth.near',one:0,id:owner.id,exact:true};
    const first = P.list?.length;
    const controlsOn = list => {
      for (const q of list) {
        const { x,z,r,h,kind,cap,model } = q;
        if (kind === 'lamp') {
          const level = clip(read(state.lamps,q.id) ?? read(state.lamps,q.param) ?? +!!q.active);
          if (!far) P.part(bezel,'metal',nickel,{x,y:h,z,size:r*1.37});
          if (!far || level) P.part(far ? disc : led,'lamp',q.light,{x,y:h+.02,z,size:r,glow:.015+level*2.1});
          if (!far && level) P.light(x,h+r,z,r*7,q.light,.48*level);
        } else if (kind === 'knob') {
          const turn = (amount(q,state)-.5)*.75*tau;
          if (far) {
            if (q.flat) P.part(disc,'enamel',cap,{x,y:h+.04,z,size:r});
            if (px > 2) P.part(tile,'paper',q.index,{x:x+.49*r*Math.sin(turn),y:h+.068,z:z-.49*r*Math.cos(turn),turn,size:[.18*r,.018,.62*r]});
            continue;
          }
          const o = {x,y:h,z,turn,size:[r,r*(.055+.945*lod),r]};
          const start = P.list?.length;
          const suffix = lite ? 'Lite' : '';
          P.part(model+'body'+suffix,'enamel',model==='knurl' ? rubber : cap,o);
          if (A.profiles[model][3]) P.part(model+'cap'+suffix,model==='knurl'?'enamel':'aluminium',model==='knurl'?cap:nickel,o);
          P.part(model+'mark'+suffix,'enamel',q.index,{...o,how:[0,0,-1]});
          if (model === 'tall' || model === 'dial') P.part('s.skirt','paper',pale(cap) ? black : ivory,o);
          if (owner && P.list) {
            const instance = {kind:'synth.'+model+(lite?'Lite':''),one:owner.one+':'+q.id,id:owner.id};
            for (let i = start; i < P.list.length; ++i) P.list[i][6] = instance;
          }
        } else if (kind === 'slider') {
          const v = (amount(q,state)-.5)*q.travel, X = q.across ? x+v : x, Z = q.across ? z : z-v, turn = q.across ? Math.PI/2 : 0;
          if (!far || q.flat) P.part(box,'rubber',black,{x,y:h,z,turn,size:[r*.52,.085,q.travel+r*.65]});
          P.part(soft,'enamel',cap,{x:X,y:h+.22,z:Z,turn,size:[r*1.84,.48,r*.96]});
          if (!far) P.part(box,'paper',pale(cap)?black:ivory,{x:X,y:h+.47,z:Z,turn,size:[r*1.5,.03,r*.105]});
        } else if (kind === 'jack') {
          if (!far) {
            P.part(nut,'springSteel',nickel,{x,y:h,z,size:r});
            P.part(bezel,'metal',cap,{x,y:h+r*.33,z,size:r*.81});
            P.part(disc,'rubber',black,{x,y:h+.23*r,z,size:r*.52});
          }
          if (q.plug) P.part(far ? plate : boot,'rubber',q.plug,far ?
            {x,y:h+2*r,z,size:[r,4*r,r]} : {x,y:h,z,size:r});
        } else {
          const on = kind === 'key' ? read(state.keys,q.param) : amount(q,state) >= .5;
          if (q.drum) {
            const status = read(state.marks, q.param);
            if (!far) {
              const disabled = status === 'disabled';
              P.part(soft,disabled ? 'rubber' : 'enamel',disabled ? [.22,.22,.22] : on ? [1,.42,.09] : cap,
                { x, y:h+.31, z, size:[2*r,.43,q.height*scale] });
              if (disabled) continue;
              if (status === 'play') P.part(plate,'lamp',hot,
                { x, y:h+.54, z:z-17*scale, size:[r,.025,.18], glow:1 });
              if (on || (status && status !== 'play')) {
                const wide = status === 'current' ? 32 : status === 'queued' ? 19 : 10;
                P.part(plate,'rubber',black,{ x, y:h+.54, z:z+17*scale, size:[wide*scale,.025,.18] });
              }
            }
            continue;
          }
          if (!far || q.flat) {
            P.part(soft,'rubber',black,{x,y:h,z,size:[r*2.12,.18,q.pad && q.height ? q.height*scale : r*1.65]});
            P.part(soft,'enamel',cap,{x,y:h+(on ? .18:.32),z,roll:q.rocker?(on ? .32:-.32):0,size:[r*1.9,.43,q.pad && q.height ? q.height*scale*.95 : r*1.4]});
          }
          if (on || !far) P.part(far ? disc : led,'lamp',hot,{x,y:h+(on ? .405:.545),z:z-.19*r,size:r*.162,glow:on ? 1.5 : 0});
          if (on && !far) P.light(x,h+.56,z,r*1.23,hot,.16);
        }
      }
    };
    try {
      send(P,body);
      P.in(deck, () => {
        send(P,face); send(P,far ? fine : detail);
        if (far) send(P,picture);
        else { if (px*scale >= .26) send(P,silk); if (px*scale >= .38) send(P,lettering); }
        controlsOn(sloping);
        for (const q of screens) display(P,state,q,far);
      });
      if (keys) P.in(level, () => {
        send(P,tray); controlsOn(keyShelf);
        if (!far && px > 10 && keyShelf.length && parts[shelfInk].i.length) P.part(shelfInk,'paper',ivory,{});
        if (far) send(P,printedKeys);
        else for (let i=0; i<active.length; i++) {
          const k = active[i], pose = k.pose;
          pose.roll = clip(read(state.keys,k.n) || 0)*.048;
          pose.y = k.y-pose.roll*k.d/2;
          if (P.joint) P.joint(box,'enamel',k.colour,pose);
          else P.part(box,'enamel',k.colour,pose);
        }
      });
      if (owner && P.list) for (let i = first; i < P.list.length; ++i) if (P.list[i][6] === owner) P.list[i][6] = group;
    } finally { current = prev; }
  }
  // For a hand and for the real displays: where the deck lies, how a pixel of the panel goes to it, and what stands there.
  const lies = { y:lip,z:footZ,roll:angle,length,scale,wide,end,margin,plates:p.plates,modules:p.modules || [],drums:p.drums,screens,controls,keys:active,modular:!!p.modular };
  return { lies,size:[width,depth,high+Math.max(1,...controls.map(q=>q.r*1.5))], spots,parts,draw,far:(P,state)=>draw(P,state,true),speaker:point(sx,.2,sz) };
}
root.S88SynthLook = { paint, make, more };
})(typeof window !== 'undefined' ? window : globalThis);
