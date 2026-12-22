// STELLATE 88 system software: the toolkit. Immediate mode: every frame the views draw their
// controls and register hit regions; input goes to the topmost region. Every control measures
// its text and never overflows (an overflow is recorded in K.lint, which the tests fail on),
// every control has a tooltip, double-click resets, menus select on click and on release.
// Defines window.S88K.
(function () {
'use strict';
const G = window.S88G, K = window.S88K = /** @type {S88KitApi} */ ({});
/** @type {(v: number, a: number, b: number) => number} */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
K.clamp = clamp;
// Two rows share the section's time scale. The last pattern may stop
// short. For dense sections keep the totals legible instead of aliasing.
K.loopRuler=(id,x,y,w,{steps,len,bars,track})=>{
  G.fill(x,y,w,38,'g2');
  const label=w<340?108:158, width=w-label-6, left=x+label;
  const edge=(/** @type {number} */ i)=>left+Math.round(width*i/steps);
  for (let r=0;r<2;r++) {
    const top=y+4+r*16, unit=r?len:steps/bars;
    const size=len+(len===1?' STEP':' STEPS'), full=track+' / '+size;
    const name=r?(G.tw(full,'small')<=label-10?full:size):bars+(bars===1?' BAR':' BARS');
    K.elide(id+'.'+r,x+6,top+6,label-10,name,'white','small');
    if (width*unit/steps<4) {
      const n=Math.floor(steps/unit), extra=steps%unit;
      K.elide(id+'.total'+r,left,top+6,width,r?n+' LOOPS'+(extra?' + '+extra+' STEPS':''):steps+' STEPS','white','small');
      continue;
    }
    for (let i=0;i<steps;i+=unit) {
      const right=Math.min(i+unit,steps), shade=!r?'g11':right-i<unit?'amber':'plus';
      G.fill(edge(i),top,Math.max(1,edge(right)-edge(i)-2),12,shade);
      if (width/steps>=4)
        for (let j=i+1;j<right;j++) G.fill(edge(j),top+9,1,3,'g2');
    }
  }
};
// The compact studio and the workstation follow the same transport and chip state.
K.tapeReels=(x,cy,display,radius,l,speed)=>{
  const centres=[x+Math.round(display*.27),x+Math.round(display*.73)];
  const hub=Math.min(10,Math.round(radius*.33));
  for (const [i,cx] of centres.entries()) {
    G.disc(cx,cy,radius,'g8'); G.disc(cx,cy,radius-2,'g2');
    G.disc(cx,cy,radius-5,'ink'); G.disc(cx,cy,radius-8,'g4');
    const turns=Math.max(1,Math.round(l.frames*speed/36000000));
    const phase=2*Math.PI*(l.state==='REC'?l.frames*speed/36000000:l.pos*turns);
    for(let j=0;j<3;j++){
      const angle=phase+j*2*Math.PI/3;
      const dx=Math.cos(angle), dy=Math.sin(angle);
      G.line(cx,cy,cx+dx*(radius-3),cy+dy*(radius-3),'g10',6);
      G.disc(cx+dx*radius*.66,cy+dy*radius*.66,3,'ink');
    }
    G.disc(cx,cy,hub,'g12'); G.disc(cx,cy,Math.round(hub*.6),'ink'); G.disc(cx,cy,2,'white');
    const roller=cx+(i?-1:1)*Math.round(radius*.67), bottom=cy+radius+10;
    // Leave each spool tangent to its rim, then run under the guide.
    const dir=i?1:-1;
    G.line(cx+dir*radius*.51,cy+radius*.86,roller,bottom,'amber',2);
    G.line(roller,bottom,x+display/2,bottom,'amber',2);
    G.disc(roller,bottom-4,5,'g8'); G.disc(roller,bottom-4,2,'ink');
  }
  G.fill(x+display/2-12,cy+radius+1,24,8,'g10');
};
// Four sixteenths lead into the shared start. Keep the count in the same
// place as the numbers change, including when a cycle is shorter than a beat.
K.loopCount=(x,cy,w,cycle)=>{
  const {left,label}=cycle;
  const compact=w<240 ? label.replace('Meet in ','In ').replace('Starts stay apart / Cycle ','Offset / Cycle ') : label;
  const lights=left!==null && G.tw(compact,'small')+32<=w;
  if (lights) for (let i=0;i<4;i++) {
    const colour=left===0?'amber':left<=4 && i>=4-left?'white':'g5';
    G.fill(x+w-26+i*7,cy-3,5,7,colour);
  }
  K.elide('lp.meet',x,cy,w-(lights?32:0),compact,left===0?'amber':'white','small');
};
K.lossWave=(left,mid,span,amp,route,l)=>{
  const shape=route?.shape||0, cursor=left+span*(l.lfoPhase||0);
  G.line(left,mid,left+span,mid,'g5');
  for(let i=0;i<=4;i++) G.line(left+span*i/4,mid-amp,left+span*i/4,mid+amp,'g4');
  let last=0;
  for(let i=0;i<=span;i++){
    const t=(i/span+(route?.offset||0)/360)%1, tri=1-4*Math.abs(t-.5);
    const v=shape===1?tri:shape===2?2*t-1:shape===3?(t<.5?1:-1):tri*(1.5-.5*tri*tri);
    const py=mid-v*amp;
    if(i) G.line(left+i-1,last,left+i,py,route?.target?'select':'g7',2);
    last=py;
  }
  if(route?.target){
    G.line(cursor,mid-amp-6,cursor,mid+amp+6,'amber');
    G.disc(cursor,mid-amp*(l.lfoValue||0),4,'white');
  }
};
// Both displays show the same interpolation through held steps. Draw each
// step separately so an attack never looks like a slide from the last step.
K.laneCurve = ({heldVals,shapedAt},lane,x,y,stepWidth,height) => {
  const {shape,intensity=50}=lane;
  if (!shape || shape==='STEP') return;
  const loop=!lane.play || lane.play==='LOOP';
  const held=heldVals(lane.vals,loop), n=held.length;
  // Song3::laneValue repeats the final step at the ping-pong turn.
  const at=(/** @type {number} */ i)=>{
    if (loop) return held[(i+n)%n];
    if (i<n) return held[i];
    return lane.play==='PINGPONG' ? held[2*n-1-i] : held[n-1];
  };
  const samples=clamp(Math.round(stepWidth/3),2,16);
  const ink=lane.on===0?'g9':'white';
  for (let i=0;i<n;i++) {
    const current=held[i];
    if (current==null) continue;
    const prev=at(i-1)??current, next=at(i+1)??current, after=at(i+2)??next;
    let px=x+i*stepWidth, py=y;
    for (let j=0;j<=samples;j++) {
      const t=j/samples, qx=x+(i+t)*stepWidth;
      const v=shapedAt(shape,intensity,prev,current,next,after,t);
      const qy=y+height-1-(height-2)*clamp(v,0,127)/127;
      if (j) G.line(px,py,qx,qy,ink,1);
      px=qx; py=qy;
    }
  }
};

// The dark edge separates the playhead from bright lane values.
K.laneCursor=(x,y,sw,h,step)=>{
  if (step==null) return;
  const left=Math.round(x+step*sw);
  const cap=Math.max(2,Math.min(10,Math.round(sw)));
  G.fill(left,y,3,h,'ink');
  G.fill(left,y,cap,5,'ink');
  G.fill(left,y,2,h,K.PLAYHEAD);
  G.fill(left,y,cap-1,4,K.PLAYHEAD);
};

K.H = 18; // the standard control height
K.ROW = 22; // the standard row pitch
// the machine's constants: one of each, HI-RES and LO-RES alike
K.PLAYHEAD = 'play'; // where the song is playing: a line in this colour (every grid, every page, both modes)
K.STRIPE = 4; // a track's colour as a stripe down the left of what is the track's: this wide
K.MS_ROW = 18; // MUTE and SOLO in a row of tracks (the track list, PERFORM's rows): this wide (MIX's strips share the strip)
K.PRIMARY = { face: 'plusDk', ink: 'white' }; // the button that does the thing (OK, LOAD, ADD): white on green
// Draw a short held note between decay and release, as on the Sound page.
K.envelopeGraph = (x,y,w,h,e) => {
  G.well(x,y,w,h,'well');
  const decay=(e.a||0)+(e.d||0), total=decay+300+(e.r||0);
  const sx=(/** @type {number} */ ms)=>Math.round(x+2+ms/total*(w-5));
  const top=y+3, bottom=y+h-3, level=Math.round(bottom-(bottom-top)*(e.s||0)/100);
  const pts=[[x+2,bottom],[sx(e.a||0),top],[sx(decay),level],[sx(decay+300),level],[sx(total),bottom]];
  G.alpha(0.45); G.fillPoly(pts,'t3'); G.alpha(1); G.poly(pts,'wellHi',1);
};
// The workstation and studio share pitch geometry, highlights and split white-key hits.
K.keyboard = (x0,y,w,h,{base,nWhite,track,down,guide,keyHit,zones=()=>[],offScale,mark,dot,octaves=true,blackFraction=0.6}) => {
  const kw=w/nWhite;
  let wi = 0; const blacks = [];
  for (let n = base; wi < nWhite; ++n) {
    const pc = n % 12, white = [0, 2, 4, 5, 7, 9, 11].includes(pc);
    if (!white) { blacks.push([x0 + wi * kw - kw * 0.32, n]); continue; }
    const x = x0 + wi * kw, on = down(n);
    const zk = zones(n), kc = G.TRACK[(zk.length ? zk[0].t : track) % 8]; // (a key in a zone: the zone's track's colour, its edge too)
    G.fill(x, y, kw - 1, h, on ? kc : 'paper');
    G.fill(x, y + h - 3, kw - 1, 3, on ? kc + 'd' : zk.length ? kc : (G.look === 'smooth' ? 'paper2' : 'g10'));
    if (offScale(n)) G.fill(x + 2, y + h - 10, kw - 5, 4, G.look === 'smooth' ? 'paper2' : 'g11');
    if (octaves && pc === 0) K.label('kb.c' + n, x + 2, y + h - 12, kw - 3, 'C' + (Math.floor(n / 12) - 1), 'g6', 'small');
    mark?.(n, x, kw - 1);
    dot?.(n, x, kw - 1, y + 30, 't2');
    guide(n, x + kw / 2, false);
    // a white key's hit: under the black keys, full width; between them, as wide as the gap (no two keys overlap)
    const bl = [2, 4, 7, 9, 11].includes(pc) ? kw * 0.32 : 0, br = [0, 2, 5, 7, 9].includes(pc) && wi < nWhite - 1 ? kw * 0.32 : 0;
    keyHit('k' + n + '.u', x + bl, y, kw - bl - br - (br ? 0 : 1), h * blackFraction, n, y, h, 'k' + n);
    keyHit('k' + n, x, y + h * blackFraction, kw - 1, h * (1-blackFraction), n, y, h);
    wi++;
  }
  for (const [x, n] of blacks) { const on = down(n), zk = on ? zones(n) : []; G.fill(x, y, kw * 0.64, h * blackFraction, on ? G.TRACK[(zk.length ? zk[0].t : track) % 8] : 'black'); G.fill(x + 1, y + h * blackFraction - 3, kw * 0.64 - 2, 2, on ? 'white' : (G.look === 'smooth' ? 'mBorder' : 'g4')); mark?.(n, x, kw * 0.64); dot?.(n, x, kw * 0.64, y + 12, 'white'); guide(n, x + kw * 0.32, true); if (x >= x0) keyHit('k' + n, x, y, kw * 0.64, h * blackFraction, n); }
};
// Keep selected tones distinct from the chord currently sounding.
K.chordKeyboard=(x,y,w,h,tones,press,playing,mirror)=>{
  const blackHeight=Math.min(h*0.6,h-28);
  const active=new Set(playing.map(tone=>tone.pc));
  const byPitch=new Map(tones.map(tone=>[tone.pc,tone]));
  const names=window.S88Chords.rootNames(window.S88.song);
  K.keyboard(x,y,w,h,{blackFraction:blackHeight/h,
    base:0,nWhite:7,track:0,octaves:false,offScale:()=>false,down:()=>false,
    guide(pc,cx,black) {
      const tone=byPitch.get(pc);
      if (active.has(pc)) G.fill(cx-7,y+1,14,4,'plus');
      const width=Math.min(black?26:40,Math.floor(w/7*(black?0.64:1))-1), mid=y+Math.round(black?blackHeight/2+1:(h+blackHeight)/2-1);
      if (tone) G.fill(Math.round(cx-width/2),mid-12,width,24,tone.interval?'select':'amber');
      K.elide('chord.name'+pc,cx-width/2,mid,width,tone?.name || names[pc],
        tone?(tone.interval?'white':'ink'):(black?'g11':'g6'),'ui','center');
    },
    keyHit(key,x,yy,w,height,pc,vy,vh,main) {
      const id='root'+key, tone=byPitch.get(pc);
      const label=names[pc];
      const tip=(tone?(tone.interval?tone.name+', chord tone. Set root to '+label:tone.name+', root. Hear chord'):'Set root to '+label)+(active.has(pc)?', playing':'');
      const click=()=>press(pc);
      // A white key's narrow neck extends its full-width touch target below.
      K.region(x,yy,w,height,{id,tip,small:!!main,cmd:tone?.interval===0?'chord.select':'chord.root',click});
      mirror?.(id,x,yy,w,height,tip,click,!!tone);
    }
  });
};
// a thing chosen (a frame, a route, a tab of operators): two pixels of amber round it
K.selFrame = (x, y, w, h) => G.frame(x - 1, y - 1, w + 2, h + 2, 'amber', 2);

// ======================================================================= state (in the one store, ui/os/core/state.js)
const U = window.S88State.U;
for (const k of /** @type {const} */ (['menu', 'dialog', 'edit', 'drag', 'hover', 'tipHide'])) Object.defineProperty(K, k, { get: () => U.ui[k], set: v => { U.ui[k] = v; }, enumerable: true });
Object.defineProperty(K, 'scrolls', { get: () => U.scrolls, set: v => { U.scrolls = v; } });
K.hits = [];
K.mouse = { x: -100, y: -100, shift: false, alt: false, meta: false, inside: false, still: 0 };
K.toast = { text: '', t: -1e9 };
K.lint = new Map(); // id -> {text, need, have}
K.tipless = new Set();
K.cmdless = new Set(); // regions a person can click that name no command (the registry lint)
K.transient = null; // a transient panel (this frame's): {x, y, w, h, close}; a press outside it closes it, and goes on to what is under it
K.focus = null; // the id of what was pressed last that takes keys (a region's focus); K.keyFor[id] = { fn(e), hits } its keys, set as it draws
K.keyFor = {};
K.tapHook = null; // LO-RES's (ui/os/lores/lo-frame.js): (region, x, y, event) -> true when it took the press
K.onEdit = () => {}; // main sets this: called after any gesture (the kernel looks for edits made in place)
K.now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
K.say = s => { K.toast = { text: s, t: K.now() }; };
// the screen is the host (os/host/host.js): the core says and asks through it, never through the kit
if (window.S88Host) window.S88Host.use({
  say: s => K.say(s), now: () => K.now(), frame: () => K.hits, gesture: () => K.drag ? 'drag:' + K.drag.t0 : null,
  confirm: (q, yes) => K.confirm(q.title, q.text, q.ok || 'OK', yes),
  prompt: (q, answer) => K.prompt(q.title, q.text, q.value, answer, { max: q.max, upper: q.upper }),
});
const C = () => window.S88C; // the command registry (ui/os/core/commands.js)
let lastDown = { id: '', t: 0 };
let layer = 0; // 0 the screen, 1 a menu, 2 a dialog
K.overlayBegin = l => { layer = l; };
K.layerNow = () => layer;

// ======================================================================= regions
K.scrollHost = null; // a region that scrolls what is drawn in it (LO-RES's lists): a drag that starts on a control in it, along its axis, scrolls it
K.region = (x, y, w, h, opts) => {
  const o = /** @type {Region} */ (opts); // (it is one now: where it is, its layer)
  o.x = x; o.y = y; o.w = w; o.h = h; o.layer = layer;
  const acts = o.down || o.click || o.wheel || o.hwheel || o.dbl || o.move;
  if (K.scrollHost && o !== K.scrollHost && !o.pass && layer === K.scrollHost.layer) { o.pass = K.scrollHost; if (K.scrollHost.clipTo) K.scrollHost.clipTo(o); } // (a drag that starts on anything in the list scrolls it, a button that cannot be pressed now too)
  if (!o.tip && acts) K.tipless.add(o.id);
  if (acts && layer === 0) {
    const ids = o.cmds || (o.cmd ? [o.cmd] : []);
    if (!ids.length || (C() && ids.some(c => !C().get(c)))) K.cmdless.add(o.id + (ids.length ? ' (' + ids.join(',') + ')' : ''));
  }
  K.hits.push(o); return o;
};
// the overlap lint: no two controls (regions a person can use, on the screen's layer) may overlap, unless one holds
// the other whole (a button on a panel that scrolls, a note on the grid it sits in: the one on top takes the click
// where it is, the one under it everywhere else) or the one under says so (o.under: a background meant to be
// covered), or the one on top floats (o.float: a handle drawn over a picture, such as a morph path's leg, that is
// meant to sit across what is under it). A partial overlap means a control hides part of another. K.overlapCheck()
// returns them, as "a × b". A modal region (o.modal: a popover's click-away) hides what was drawn under it before.
K.overlaps = new Set();
K.overlapCheck = () => {
  let m = -1; K.hits.forEach((h, i) => { if (h.modal && h.layer === 0) m = i; });
  const md = m >= 0 ? K.hits[m] : null, hidden = /** @type {(h: Region, i: number) => boolean | null} */ (h, i) => md && i < m && h.x >= md.x && h.y >= md.y && h.x + h.w <= md.x + md.w && h.y + h.h <= md.y + md.h;
  const hs = K.hits.filter((h, i) => !hidden(h, i) && h.layer === 0 && !h.under && h.w > 0 && h.h > 0 && (h.down || h.click || h.wheel || h.hwheel || h.dbl || h.move)).sort((a, b) => a.x - b.x);
  const E = 0.5, inside = /** @type {(a: Region, b: Region) => boolean} */ (a, b) => b.x >= a.x - E && b.y >= a.y - E && b.x + b.w <= a.x + a.w + E && b.y + b.h <= a.y + a.h + E;
  for (let i = 0; i < hs.length; ++i) {
    const a = hs[i];
    for (let j = i + 1; j < hs.length && hs[j].x < a.x + a.w - E; ++j) {
      const b = hs[j];
      if (b.y >= a.y + a.h - E || a.y >= b.y + b.h - E || b.x >= a.x + a.w - E) continue;
      const same = Math.abs(a.x - b.x) < E && Math.abs(a.y - b.y) < E && Math.abs(a.w - b.w) < E && Math.abs(a.h - b.h) < E;
      if (a.float || b.float) continue;
      if (same ? a.id !== b.id : !inside(a, b) && !inside(b, a)) K.overlaps.add(a.id + ' × ' + b.id);
    }
  }
  return K.overlaps;
};
// a control whose value is a destination (M.DESTS: what a route or a lane can move) carries o.dest ({id, t}): a
// right-click on it opens MODULATE / AUTOMATE (K.destHook.menu), a cyan M marks it when routes move it, and its tooltip
// lists them (K.destHook.routes). The hook is the screen's (ui/os/hires/pages/v-mod.js); the toolkit only asks it.
K.destHook = null;
// what moves a control, said after its tip; kept a short phrase: the routes' numbers dropped when there are several or
// it runs long, then only how many
K.movedBy = (t, r) => { if (!r || !r.length) return t; const full = t + '. Moved by ' + r.join(', '); if (r.length === 1 && full.length <= 80) return full;
  const bare = t + '. Moved by ' + r.map(x => String(x).replace(/ \(route \d+\)$/, '')).join(', '); if (bare.length <= 80) return bare; const n = t + '. Moved by ' + r.length + (r.length === 1 ? ' route' : ' routes'); return n.length <= 80 ? n : t; }; // (a long tip: as it is, the M mark says it is moved)
/** @param {CmdBound & { dest?: RouteDest | null }} o */
const destTip = o => { const t = o.tip || o.label || ''; if (!o.dest || !K.destHook) return t; return K.movedBy(t, K.destHook.routes(o.dest)); };
// the text lint (the design sweep's, tools/shots.mjs, and LO-RES's every view, tests/ui/lores.js): no two strings drawn
// on one layer overlap, and no string runs across the edge of a control of its layer (a label inside its control, or
// wholly beside it, is fine). A layer: the screen's, or an overlay's (a menu, the number pad, a card), which is drawn
// over the screen and is not held against what it covers. Its record is the strings G.text drew while G.texts was an
// array, each cut by the clip it was drawn in. Returns "where: what" lines. As the overlap lint: a modal region (a cube
// laid over the page, a popover's click-away) hides the strings and the controls drawn under it before
K.textCheck = (texts, hits) => {
  const out = [], E = 1;
  let m = -1; (hits || []).forEach((h, i) => { if (h.modal && !h.layer) m = i; });
  const md = m >= 0 ? /** @type {Region[]} */ (hits)[m] : null, under = /** @type {(r: Rect, i: number) => boolean | null} */ (r, i) => md && i < m && r.x >= md.x && r.y >= md.y && r.x + r.w <= md.x + md.w && r.y + r.h <= md.y + md.h;
  // (a string's at: how many regions there were when it was drawn)
  texts = texts.filter(t => (t.layer || 0) || !under(t, t.at == null ? Infinity : t.at - 1));
  hits = (hits || []).filter((h, i) => h.layer || !under(h, i));
  /** @param {TextRecord} t @returns {{ x: number, y: number, w: number, h: number, s: string, layer: number } | null} */
  const cut = t => { const c = t.clip, layer = t.layer || 0; if (!c) return { x: t.x, y: t.y, w: t.w, h: t.h, s: t.s, layer }; const x0 = Math.max(t.x, c.x), y0 = Math.max(t.y, c.y), x1 = Math.min(t.x + t.w, c.x + c.w), y1 = Math.min(t.y + t.h, c.y + c.h); return x1 - x0 > E && y1 - y0 > E ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0, s: t.s, layer } : null; };
  const ts = /** @type {{ x: number, y: number, w: number, h: number, s: string, layer: number }[]} */ (texts.map(cut).filter(Boolean));
  /** @param {Rect} a @param {Rect} b */
  const hit = (a, b) => a.x + a.w - E > b.x && b.x + b.w - E > a.x && a.y + a.h - E > b.y && b.y + b.h - E > a.y;
  for (let i = 0; i < ts.length; ++i) for (let j = i + 1; j < ts.length; ++j) if (ts[i].layer === ts[j].layer && ts[i].s !== ts[j].s && hit(ts[i], ts[j])) out.push('text over text: "' + ts[i].s + '" × "' + ts[j].s + '" at ' + Math.round(ts[i].x) + ',' + Math.round(ts[i].y));
  const ctl = (hits || []).filter(h => !h.under && !h.modal && h.w > 4 && h.h > 4 && (h.down || h.click || h.dbl));
  /** @param {Rect} t @param {Rect} h */
  const inside = (t, h) => t.x >= h.x - E && t.y >= h.y - E && t.x + t.w <= h.x + h.w + E && t.y + t.h <= h.y + h.h + E;
  for (const t of ts) for (const h of ctl) if ((h.layer | 0) === t.layer && hit(t, h) && !inside(t, h)) { out.push('text across a control: "' + t.s + '" × ' + h.id + ' at ' + Math.round(t.x) + ',' + Math.round(t.y)); break; }
  return out;
};
// the bounds lint: nothing a person can use lies off the 1024 x 640 screen (a menu, a pop-up, a page's control), and a
// control drawn in a panel (after it, before the next) stays inside it: a row of buttons that runs past its panel's
// edge is found here. K.boundsCheck() returns them, as "id: why".
K.bounds = new Set();
K.boundsCheck = () => {
  const E = 1, acts = /** @type {(h: Region) => unknown} */ h => h.down || h.click || h.wheel || h.hwheel || h.dbl || h.move || h.choose;
  for (const h of K.hits) if (acts(h) && (h.x < -E || h.y < -E || h.x + h.w > G.W + E || h.y + h.h > G.H + E)) K.bounds.add(h.id + ': off the screen (' + Math.round(h.x) + ',' + Math.round(h.y) + ' ' + Math.round(h.w) + 'x' + Math.round(h.h) + ')');
  K.panels.forEach((rec, i) => { if (rec.stop) return; const p = /** @type {PanelBox} */ (rec);
    const end = i + 1 < K.panels.length ? K.panels[i + 1].at : K.hits.length;
    for (let j = p.at; j < end; ++j) { const h = K.hits[j]; if (!acts(h) || h.layer !== p.layer || h.modal || h.float) continue;
      if (h.x < p.x - E || h.y < p.y - E || h.x + h.w > p.x + p.w + E || h.y + h.h > p.y + p.h + E) K.bounds.add(h.id + ': past its panel ' + p.title + ' (' + Math.round(h.x + h.w) + ' > ' + Math.round(p.x + p.w) + ')'); }
  });
  return K.bounds;
};
K.over = (x, y, w, h) => K.mouse.x >= x && K.mouse.x < x + w && K.mouse.y >= y && K.mouse.y < y + h;
K.isHover = id => K.hover && K.hover.id === id;
K.isDrag = id => K.drag && K.drag.h.id === id;
K.find = (x, y) => {
  const top = K.dialog ? 2 : K.menu ? 1 : 0;
  for (let i = K.hits.length - 1; i >= 0; --i) { const h = K.hits[i]; if (h.layer < top) continue; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h; }
  return null;
};
// Poll once per frame during a timeline drag. Dwell before advancing so
// releasing a handle at the edge still lands on the visible boundary.
K.edgeStep = (left,right,margin=12) => {
  const d=K.drag;
  if (!d?.moved) return 0;
  const dir=d.lx<=left+margin && d.lx<d.x0-3 ? -1 :
    d.lx>=right-margin && d.lx>d.x0+3 ? 1 : 0;
  const now=K.now();
  if (dir!==d.edgeDir) {
    d.edgeDir=dir;
    d.edgeAt=now+K.REPEAT[0];
  }
  if (!dir || now<d.edgeAt) return 0;
  d.edgeAt=now+160;
  return dir;
};
K.byId = id => K.hits.find(h => h.id === id);

// ======================================================================= input (main forwards the DOM events in logical coordinates)
K.pointerDown = (x, y, e = {}) => {
  Object.assign(K.mouse, { x, y, shift: !!e.shiftKey, alt: !!e.altKey, meta: !!(e.metaKey || e.ctrlKey), inside: true });
  K.tipHide = true;
  const h = K.find(x, y);
  K.focus = h && h.focus ? h.focus : null; // (the keys go to what was pressed last, when it takes them: K.keyFor)
  if (K.edit && (!h || (h.id !== K.edit.id && !h.keepEdit))) K.commitEdit(); // (LO-RES's keyboard types into the field: it keeps it)
  if (K.menu && (!h || h.layer < 1)) {
    const repeat=K.menu.onDoubleClickOutside;
    K.menu=null;
    // A control with both a click menu and a double-click action can
    // recognise the second press on its own bounds without click-through.
    if (repeat && !e.button && K.now()-lastDown.t<400) repeat(x,y);
    lastDown={id:'',t:0};
    return;
  }
  if (K.transient && !(x >= K.transient.x && x < K.transient.x + K.transient.w && y >= K.transient.y && y < K.transient.y + K.transient.h)) { const t = K.transient; K.transient = null; t.close(); }
  if (K.tapHook && K.tapHook(h, x, y, e)) return; // LO-RES: the info mode takes the tap (it says what the thing does)
  if (!h) return;
  const now = K.now();
  if (h.dbl && lastDown.id === h.id && now - lastDown.t < 400) { lastDown = { id: '', t: 0 }; h.dbl(x, y); K.onEdit(); return; }
  lastDown = { id: h.id, t: now };
  K.drag = { h, x0: x, y0: y, lx: x, ly: y, acc: 0, moved: false, t0: now };
  if (e.button === 2 && h.dest && !h.ownMenu && K.destHook) { K.drag = null; K.destHook.menu(h.dest, x, y); return; } // MODULATE / AUTOMATE
  if (h.down) h.down(x, y, e);
};
K.pointerMove = (x, y, e = {}) => {
  if (Math.abs(x - K.mouse.x) + Math.abs(y - K.mouse.y) > 0.5) { K.mouse.still = K.now(); K.tipHide = false; }
  if (K.menu && (x!==K.mouse.x || y!==K.mouse.y)) K.menu.focus=undefined;
  Object.assign(K.mouse, { x, y, shift: !!e.shiftKey, alt: !!e.altKey, inside: true });
  const d = K.drag; if (!d) return;
  if (Math.abs(x - d.x0) + Math.abs(y - d.y0) > 3) d.moved = true;
  // a drag along a scrolling list's axis that began on a control in it (a button, a bar that moves sideways): the
  // list takes it (the control lets go, and is not clicked)
  if (!d.passed && d.h.pass && Math.max(Math.abs(x - d.x0), Math.abs(y - d.y0)) > 6) {
    const along = d.h.pass.axis === 'x' ? Math.abs(x - d.x0) > Math.abs(y - d.y0) : Math.abs(y - d.y0) >= Math.abs(x - d.x0);
    if (along && (!d.h.move || (d.h.axis && d.h.axis !== d.h.pass.axis))) { const o = d.h; d.passed = true; if (o.up) o.up(x, y, d); d.h = /** @type {Region} */ (o.pass); if (d.h.down) d.h.down(d.x0, d.y0, e); }
  }
  if (d.h.move) d.h.move(x, y, x - d.lx, y - d.ly, e);
  d.lx = x; d.ly = y;
};
// a press let go of without its click (a second finger came down: the screen is being pinched, ui/os/shell/main.js)
K.pointerCancel = () => { const d = K.drag; K.drag = null; if (d && d.h.up) d.h.up(d.lx, d.ly, d); };
K.pointerUp = (x, y) => {
  const d = K.drag; K.drag = null;
  if (!d) return;
  Object.assign(K.mouse, { x, y });
  if (d.h.up) d.h.up(x, y, d);
  const inside = x >= d.h.x && x < d.h.x + d.h.w && y >= d.h.y && y < d.h.y + d.h.h;
  if (d.h.click && inside && !d.long) d.h.click(x, y, d); // (a long press showed what it does instead: LO-RES)
  // press on a menu button, drag to an item, release: that selects it
  if (K.menu && d.h.opensMenu && !inside) { const it = K.find(x, y); if (it && it.menuItem != null) /** @type {() => void} */ (it.choose)(); }
  if (d.moved || d.live) lastDown = { id: '', t: 0 }; // (a drag is not the first click of a double-click: two strokes down a field quickly were a reset)
  K.onEdit();
};
// a wheel or a trackpad: dy up and down (one notch a call, its sign), dx left and right in pixels. Shift with an
// up-and-down wheel is left and right (a mouse without a sideways wheel). A region takes hwheel(px) for sideways.
K.wheel = (x, y, dx, dy, e = {}) => {
  K.mouse.meta = !!(e.metaKey || e.ctrlKey); K.mouse.shift = !!e.shiftKey; K.mouse.alt = !!e.altKey;
  let h = K.find(x, y); if (!h) return false;
  if (!h.wheel && !h.hwheel && h.pass) h = h.pass; // (a control in a list that scrolls, with no wheel of its own: the list takes it)
  const side = dx || (e.shiftKey ? dy : 0);
  if (h.hwheel && side && Math.abs(side) >= Math.abs(dx ? dy : 0)) { h.hwheel(side, e); K.onEdit(); return true; }
  if (h.wheel && dy && !(e.shiftKey && h.hwheel)) { h.wheel(dy < 0 ? 1 : -1, !!e.shiftKey); K.onEdit(); return true; }
  return !!(h.hwheel || h.wheel);
};
K.cursor = () => {
  if (K.drag) return K.drag.h.cursorDrag || K.drag.h.cursor || 'arrow';
  if (K.edit && K.hover && K.hover.id === K.edit.id) return 'beam';
  return K.hover ? (K.hover.cursor || 'arrow') : 'arrow';
};

// ======================================================================= text that must fit
// Draws s inside the box; if it does not fit, records it in K.lint and cuts it with an ellipsis.
K.label = (id, x, cy, w, s, c = 'ink', f = 'ui', align = 'left') => {
  s = String(s); const need = G.tw(s, f);
  if (s.includes('[object')) K.lint.set(id + ':obj', { id, text: s, need: 0, have: 0 });
  if (need > w + 0.01) { K.lint.set(id + ':' + s, { id, text: s, need: Math.ceil(need), have: Math.floor(w) }); s = G.fit(s, w, f); }
  const tw = G.tw(s, f);
  const tx = align === 'center' ? x + (w - tw) / 2 : align === 'right' ? x + w - tw : x;
  G.text(tx, cy, s, c, f);
};

// data in a space it cannot choose (a clip's name in a short clip): shortened on purpose, not a lint
K.elide = (id, x, cy, w, s, c = 'ink', f = 'ui', align = 'left') => {
  s = G.fit(String(s), w, f); if (s === '…') return;
  const tw = G.tw(s, f), tx = align === 'center' ? x + (w - tw) / 2 : align === 'right' ? x + w - tw : x;
  G.text(tx, cy, s, c, f);
};

// ======================================================================= layout
// cols(x, w, [specs], gap): specs are numbers (logical px) or 'Nfr'. Returns [[x, w], ...].
K.cols = (x, w, specs, gap = 4) => {
  const fixed = /** @type {number} */ (specs.reduce((/** @type {number} */ a, s) => a + (typeof s === 'number' ? s : 0), 0)), frs = /** @type {number} */ (specs.reduce((/** @type {number} */ a, s) => a + (typeof s === 'string' ? parseFloat(s) || 1 : 0), 0));
  const free = Math.max(0, w - fixed - gap * (specs.length - 1));
  let cx = x; return specs.map(s => { const sw = typeof s === 'number' ? s : free * (parseFloat(s) || 1) / frs; const r = /** @type {[number, number]} */ ([Math.round(cx), Math.round(cx + sw) - Math.round(cx)]); cx += sw + gap; return r; });
};
// grid(x, y, w, h, cols, rows, gap): cell(c, r, cs, rs) -> {x, y, w, h}
K.grid = (x, y, w, h, cols, rows, gap = 4) => {
  const cw = (w - gap * (cols - 1)) / cols, rh = (h - gap * (rows - 1)) / rows;
  return (c, r, cs = 1, rs = 1) => ({ x: Math.round(x + c * (cw + gap)), y: Math.round(y + r * (rh + gap)), w: Math.round(cw * cs + gap * (cs - 1)), h: Math.round(rh * rs + gap * (rs - 1)) });
};
// a flow of controls in a row: each takes the width it asks for
K.flow = (x, y, gap = 4) => { const f = { x, y, gap, take: /** @param {number} w */ w => { const at = f.x; f.x += w + gap; return at; } }; return f; };

// ======================================================================= chrome pieces
// A panel's owner colour (docs/HIG.md 4): what the panel's things belong to (a track, an operator, a send). The bars,
// lit buttons, segments and shapes drawn after it take that colour unless told another; the next panel, or the next
// frame, ends it. K.owner(col) says it where there is no panel (a strip of a mixer).
// Modern (SMOOTH) chrome contrast helper: maps default NeXT putty/ink tokens onto the dark-slate DAW surface
// while preserving dark ink on bright semantic badges (play, amber, track colours, paper, white).
const DARK_ON_BRIGHT = new Set(['play', 'amber', 'sel', 'plus', 'ok', 'warn', 'accent', 'paper', 'paper2', 'white', 'tip', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't0l', 't1l', 't2l', 't3l', 't4l', 't5l', 't6l', 't7l']);
/** @param {Colour | null | undefined} c */
const isLightCol = c => {
  const h = G.col(c);
  if (!h || h[0] !== '#') return false;
  const s = h.length === 4 ? h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.slice(1, 7);
  return parseInt(s.slice(0, 2), 16) * 299 + parseInt(s.slice(2, 4), 16) * 587 + parseInt(s.slice(4, 6), 16) * 114 > 132000;
};
const MOD_FACE = /** @type {Record<string, string>} */ ({ face: 'mPanel', g12: 'mCtrl', g13: 'mCtrlHi', g11: 'mCard', g10: 'mPanelHi', paper: 'mWell', paper2: 'mBar', g2: 'mBar', g3: 'mPanelHi', g4: 'mCtrlHi' });
/** @param {Colour} c */
const mFace = c => G.look === 'smooth' && MOD_FACE[c] ? MOD_FACE[c] : c;
/** @param {Colour} ink @param {Colour} bg */
const mInk = (ink, bg) => {
  if (G.look !== 'smooth') return ink;
  const light = isLightCol(bg) || DARK_ON_BRIGHT.has(bg);
  if (light && (ink === 'ink' || ink === 'mInk' || ink === 'white')) return 'black';
  if (!light && (ink === 'ink' || ink === 'black')) return 'mInk';
  if (!light && (ink === 'g4' || ink === 'g5' || ink === 'g6')) return 'mMuted';
  return ink;
};
K.own = null;
K.owner = col => { K.own = col || null; };
K.panels = []; // this frame's panels, in order, with where their regions start (K.boundsCheck)
K.panel = (x, y, w, h, title, o = {}) => {
  K.panels.push({ x, y, w, h, title: String(title || ''), at: K.hits.length, layer }); K.own = o.own || null;
  if (G.look === 'smooth') {
    const face = mFace(o.face || 'face');
    G.rfill(x, y, w, h, 5, face);
    G.rframe(x, y, w, h, 5, 'mBorder');
    if (title != null) {
      const th = 20, hc = o.col && o.col !== 'g3' && o.col !== 'g2' ? o.col : 'mPanelHi';
      G.rfill(x + 1, y + 1, w - 2, th, 4, hc);
      G.fill(x + 1, y + th - 2, w - 2, 3, hc);
      if (o.own && !o.col) G.fill(x + 1, y + 3, 3, th - 5, o.own);
      G.fill(x + 1, y + th + 1, w - 2, 1, 'mBorder');
      let tx = x + (o.own && !o.col ? 9 : 7);
      const tinc = o.ink ? mInk(o.ink, hc) : (isLightCol(hc) ? 'black' : 'mInk');
      if (o.icon) { G.icon(o.icon, tx, y + 5, tinc, o.acc); tx += 16; }
      K.label('panel:' + title, tx, y + 1 + th / 2, w - (tx - x) - 6 - (o.right || 0), title, tinc, 'head');
      return { x: x + 6, y: y + th + 6, w: w - 12, h: h - th - 12 };
    }
    return { x: x + 6, y: y + 6, w: w - 12, h: h - 12 };
  }
  G.fill(x + 3, y + 3, w, h, 'black'); G.alpha(1);
  G.bevel(x, y, w, h, true, o.face || 'face');
  G.frame(x - 1, y - 1, w + 2, h + 2, 'ink');
  if (title != null) {
    const th = 18, hc = o.col || 'g3';
    G.fill(x + 1, y + 1, w - 2, th, hc);
    if (o.own && !o.col) G.fill(x + 1, y + 1, K.STRIPE, th, o.own); // (whose it is: a stripe of the owner's colour)
    G.fill(x + 1, y + th + 1, w - 2, 1, 'ink');
    let tx = x + 6;
    if (o.icon) { G.icon(o.icon, x + 5, y + 4, o.ink || 'white', o.acc); tx += 16; }
    K.label('panel:' + title, tx, y + 1 + th / 2, w - (tx - x) - 6 - (o.right || 0), title, o.ink || 'white', 'head');
    return { x: x + 6, y: y + th + 6, w: w - 12, h: h - th - 12 };
  }
  return { x: x + 6, y: y + 6, w: w - 12, h: h - 12 };
};
K.section = (x, y, w, title, c = 'g4') => { // a ruled caption inside a panel
  const tw = G.tw(title, 'small');
  const lc = G.look === 'smooth' ? 'mMuted' : c;
  K.label('sec:' + title, x, y + 4, Math.min(w, tw + 1), title, lc, 'small');
  if (G.look === 'smooth') { G.fill(x + Math.min(w, tw) + 6, y + 4, Math.max(0, w - tw - 6), 1, 'mBorder'); return; }
  G.fill(x + Math.min(w, tw) + 6, y + 4, Math.max(0, w - tw - 6), 1, 'faceLo');
  G.fill(x + Math.min(w, tw) + 6, y + 5, Math.max(0, w - tw - 6), 1, 'faceHi');
};

// ======================================================================= the early-1990s desktop bevel
// At rest: a black outline, a white highlight on the top and left, a two-pixel dark grey shadow on the bottom and
// right. Pressed: the shadow swaps to the top and left and the label moves down and right a pixel. On (a toggle that
// is on): filled with its colour, still raised. A primary button (o.face) is tinted and raised like any other.
// SMOOTH (MODERN): clean rounded dark-slate control with 1px hairline border and vivid accent when active.
K.bevel3 = (x, y, w, h, pressed, face, hi = 'white', lo = 'g6') => {
  if (G.look === 'smooth') {
    const mf = mFace(face), brd = pressed ? 'mAccent' : (mf === 'mCtrlHi' ? 'mBorderHi' : 'mBorder');
    G.rfill(x, y, w, h, 3, mf);
    G.rframe(x, y, w, h, 3, brd);
    return;
  }
  G.fill(x - 1, y - 1, w + 2, h + 2, 'black');
  G.fill(x, y, w, h, face);
  if (pressed) { G.fill(x, y, w, 1, lo); G.fill(x, y, 1, h, lo); G.fill(x + 1, y + 1, w - 1, 1, 'g9'); G.fill(x + 1, y + 1, 1, h - 1, 'g9'); return; }
  G.fill(x, y, w - 1, 1, hi); G.fill(x, y, 1, h - 1, hi);
  G.fill(x, y + h - 1, w, 1, lo); G.fill(x + w - 1, y, 1, h, lo);
  if (h >= 14 && w >= 14) { G.fill(x + 1, y + h - 2, w - 2, 1, lo); G.fill(x + w - 2, y + 1, 1, h - 2, lo); }
};
// a sunken well for a value: the shadow on the top and left, the light on the bottom and right
K.sunken = (x, y, w, h, face) => {
  if (G.look === 'smooth') {
    const mf = face === 'white' ? 'mCardHi' : mFace(face);
    G.rfill(x, y, w, h, 3, mf); G.rframe(x, y, w, h, 3, face === 'white' ? 'mAccent' : 'mBorder'); return;
  }
  G.fill(x, y, w, h, face);
  G.fill(x, y, w, 1, 'g6'); G.fill(x, y, 1, h, 'g6'); G.fill(x + 1, y + 1, w - 2, 1, 'black'); G.fill(x + 1, y + 1, 1, h - 2, 'black');
  G.fill(x, y + h - 1, w, 1, 'white'); G.fill(x + w - 1, y, 1, h, 'white');
};

// ======================================================================= ghosts: what cannot be used now
K.GHOST = { ink: 'g8', face: 'g12', line: 'g9', bar: 'g6' };
K.ghostBox = (x, y, w, h, face) => {
  if (G.look === 'smooth') { G.rfill(x, y, w, h, 3, 'mBar'); G.rframe(x, y, w, h, 3, 'mBorder'); return; }
  G.fill(x, y, w, h, face || K.GHOST.face); G.frame(x, y, w, h, K.GHOST.line);
};
/** @param {CmdBound} o */
const ghostTip = o => (o.cmd && C() && C().get(o.cmd) ? C().ghostTip(o.cmd, o.args, o.tip) : o.tip) || o.label || '';
K.ghostRegion = (id, x, y, w, h, o, kind) => K.region(x, y, w, h, { id, tip: ghostTip(o), cursor: 'arrow', cmd: o.cmd, cmds: o.cmds, args: o.args, disabled: true, kind: kind || o.kind });
/** @param {CmdBound} o */
const ghosted = o => { if (o.disabled != null) return !!o.disabled; if (!(o.cmd && o.args && C() && C().get(o.cmd)) || C().readsValue(o.cmd)) return false; return !C().can(o.cmd, o.args); };
K.ghosted = ghosted;

// ======================================================================= button
// o: {cmd, args, label, icon, on, col, ink, tip, click, hold, dbl, font, disabled, acc, iconSize, flat, face, primary}.
K.button = (id, x, y, w, h, o) => {
  if (o.cmd && C()) o = Object.assign(C().buttonOpts(o.cmd, o.args), o);
  if (o.primary) o = Object.assign({ face: K.PRIMARY.face, inkOff: K.PRIMARY.ink }, o);
  const hv = K.isHover(id) && !o.disabled, pressed = K.isDrag(id) && K.over(x, y, w, h) && !o.disabled, on = !!o.on;
  const rawFace = on ? (o.col || K.own || (G.look === 'smooth' ? 'mAccent' : 'select')) : o.face ? o.face : pressed ? 'g11' : hv ? 'g13' : 'g12';
  const face = mFace(rawFace);
  if (o.disabled) { if (o.flat) G.rfill(x, y, w, h, 3, mFace(o.face || 'g12')); else K.ghostBox(x, y, w, h, on ? 'g10' : K.GHOST.face); }
  else if (o.flat) { G.rfill(x, y, w, h, 3, hv || pressed ? mFace('g13') : face); if (hv) G.rframe(x, y, w, h, 3, G.look === 'smooth' ? 'mBorderHi' : 'ink'); }
  else K.bevel3(x, y, w, h, pressed, rawFace, on ? (o.colHi || 'white') : 'white', on ? 'g4' : 'g6');
  const rawInk = o.disabled ? (G.look === 'smooth' ? 'g6' : K.GHOST.ink) : on ? (o.ink || (DARK_ON_BRIGHT.has(face) ? 'ink' : 'white')) : (o.inkOff || 'ink');
  const ink = mInk(rawInk, face);
  const isz = o.iconSize || (h >= 30 ? 24 : 12), lab = o.label != null && o.label !== '' ? String(o.label) : '';
  const f = o.font || 'ui', off = pressed && G.look !== 'smooth' ? 1 : 0;
  if (o.detail && h>=32 && !o.icon) {
    const mid=y+h/2+off, left=x+3+off;
    K.elide(id,left,mid-6,w-6,lab,ink,G.tw(lab,f)<=w-6?f:'small',o.align || 'center');
    const detailFont=G.tw(o.detail,'ui')<=w-6?'ui':'small';
    K.elide(id+'.detail',left,mid+8,w-6,o.detail,on||o.disabled?ink:mInk('g4',face),detailFont,o.align || 'center');
  } else if (o.icon && lab) {
    const close = G.tw(lab, f) > w - isz - 13, gap = close ? 3 : 5, pad = close ? 2 : 4;
    const tw = Math.min(G.tw(lab, f), w - isz - gap - 2 * pad + (close ? 0 : 3)), total = isz + gap + tw, ix = x + (o.align === 'left' ? 5 : Math.max(pad, (w - total) / 2));
    G.icon(o.icon, ix + off, y + (h - isz) / 2 + off, ink, o.disabled ? null : o.acc, isz, on && !o.disabled && o.solidOn);
    K.label(id, ix + isz + gap + off, y + h / 2 + off, w - (ix - x) - isz - gap - pad, lab, ink, f);
  } else if (o.icon) G.icon(o.icon, x + (w - isz) / 2 + off, y + (h - isz) / 2 + off, ink, o.disabled ? null : o.acc, isz, on && !o.disabled && o.solidOn);
  else K.label(id, x + 3 + off, y + h / 2 + off, w - 6, lab, ink, f, o.align || 'center');
  if (o.disabled) return K.ghostRegion(id, x, y, w, h, Object.assign({}, o, { tip: o.tip || lab }), 'button');
  return K.region(x, y, w, h, { id, cursor: 'finger', tip: o.tip || lab, kind: 'button', cmd: o.cmd, cmds: o.cmds, args: o.args, keepEdit: o.keepEdit, leads: o.leads,
    down: o.hold ? () => /** @type {(on: boolean) => void} */ (o.hold)(true) : o.down || null,
    up: o.hold ? () => /** @type {(on: boolean) => void} */ (o.hold)(false) : null,
    click: o.hold ? null : o.click ? () => /** @type {() => void} */ (o.click)() : null,
    dbl: o.dbl || null, wheel: o.wheel || null });
};
K.toggle = (id, x, y, w, h, /** @type {Bound<ButtonOpts & { get?: () => unknown, set?: (v: number) => void }, 'get' | 'set'>} */ o) => K.button(id, x, y, w, h, Object.assign({}, o, { on: !!o.get(), click: () => { o.set(o.get() ? 0 : 1); } }));

// ======================================================================= segmented choice (radio buttons in a bar)
// Uniform-set rule: labeled buttons in a segmented set all show icons or none do (never mixed).
K.seg = (id, x, y, w, h, o) => {
  const list = /** @type {(ButtonOpts | SegOpt | string)[]} */ (o.items || o.opts), n = list.length, cs = K.cols(x, w, o.widths || list.map(it => (it && /** @type {SegOpt} */ (it).w) || '1fr'), o.gap != null ? o.gap : 2);
  const idOf = o.idOf || (i => id + '.' + i), style = { col: o.col, ink: o.ink, inkOff: o.inkOff, font: o.font, iconSize: o.iconSize };
  const resolvedIcon = (/** @type {any} */ it) => {
    if (it && it.icon !== undefined) return it.icon;
    if (o.icon !== undefined) return o.icon;
    if (it && it.cmd && C() && C().get(it.cmd)) return C().buttonOpts(it.cmd, it.args).icon || null;
    return null;
  };
  const resolvedLabel = (/** @type {any} */ it) => {
    if (typeof it === 'string') return it;
    if (it && it.label !== undefined) return String(it.label || '');
    if (it && it.cmd && C() && C().get(it.cmd)) return String(C().buttonOpts(it.cmd, it.args).label || '');
    return '';
  };
  const labeled = list.filter(it => resolvedLabel(it) !== '');
  const anyIcon = labeled.some(it => !!resolvedIcon(it)), anyNoIcon = labeled.some(it => !resolvedIcon(it));
  const dropIcons = anyIcon && anyNoIcon;
  if (o.items) {
    /** @type {ButtonOpts[]} */ (list).forEach((it, i) => K.button(idOf(i), cs[i][0], y, cs[i][1], h,
      Object.assign({}, style, it.icon === undefined && o.icon !== undefined ? { icon: o.icon } : {}, it, dropIcons && resolvedLabel(it) !== '' ? { icon: null } : {}, { w: undefined })));
    return;
  }
  const cur = /** @type {() => number} */ (o.get)();
  list.forEach((op, i) => {
    const it = /** @type {SegOpt} */ (typeof op === 'string' ? { label: op } : op);
    const ic = dropIcons && (it.label || '') !== '' ? null : it.icon;
    K.button(idOf(i), cs[i][0], y, cs[i][1], h, Object.assign({}, style, { label: it.label, icon: ic, on: cur === i, acc: it.acc, cmd: it.cmd || o.cmd, args: it.cmd ? it.args : o.args,
      tip: it.tip || ((o.tip ? o.tip + ': ' : '') + (it.label || '')), click: () => { if (/** @type {() => number} */ (o.get)() !== i) /** @type {(i: number) => void} */ (o.set)(i); }, dbl: o.def != null ? () => /** @type {(i: number) => void} */ (o.set)(/** @type {number} */ (o.def)) : null }));
  });
};
// ======================================================================= tabs: a row of pages, a row of a page's views
K.tabs = (id, x, y, w, h, items, o = {}) => {
  if (o.style !== 'page') { K.seg(id, x, y, w, h, Object.assign({ items, col: o.col, font: o.font }, o, { idOf: /** @param {number} i */ i => items[i].id || id + '.' + i, widths: items.map(it => it.w || '1fr') })); return x + w; }
  let tx = x;
  items.forEach((it, i) => {
    const tid = it.id || id + '.' + i, tw = /** @type {number} */ (it.w), on = !!it.on, off = !on && it.cmd && C() && !C().can(it.cmd, it.args), hv = K.isHover(tid) && !off, ty = y;
    if (G.look === 'smooth') {
      const col = o.onCol && o.onCol !== 'g2' ? o.onCol : 'mAccent';
      if (on) { G.rfill(tx + 1, ty + 1, tw - 3, h - 2, 4, 'mPanelHi'); G.fill(tx + 4, ty + h - 3, tw - 9, 2, col); }
      else if (hv) G.rfill(tx + 1, ty + 2, tw - 3, h - 5, 4, 'mCtrl');
      const ink = on ? 'white' : off ? 'g6' : hv ? 'mInk' : 'mMuted';
      if (it.icon) G.icon(it.icon, tx + 6, ty + (on ? 5 : 6), ink, on ? col : null);
      K.label(tid, tx + (it.icon ? 20 : 6), ty + (on ? 11 : 12), tw - (it.icon ? 24 : 10), /** @type {string} */ (it.label), ink);
    } else {
      if (on) { const col = o.onCol || 'g2'; G.fill(tx, ty, tw - 1, h + (o.run || 0), col); G.fill(tx, ty, tw - 1, 1, 'white'); G.fill(tx, ty, 1, h + (o.run || 0), 'white'); G.fill(tx + tw - 2, ty, 1, h + (o.run || 0), 'black'); }
      else if (off) K.ghostBox(tx + 1, ty + 2, tw - 4, h - 6, 'g10');
      else K.bevel3(tx + 1, ty + 2, tw - 4, h - 6, false, hv ? 'g13' : 'g11');
      const ink = on ? 'white' : off ? K.GHOST.ink : 'ink';
      if (it.icon) G.icon(it.icon, tx + 6, ty + (on ? 5 : 6), ink, on ? 'amber' : null);
      K.label(tid, tx + (it.icon ? 20 : 6), ty + (on ? 11 : 12), tw - (it.icon ? 24 : 10), /** @type {string} */ (it.label), ink);
    }
    if (off) K.ghostRegion(tid, tx, ty, tw - 1, h - 3, { cmd: it.cmd, args: it.args, tip: it.tip }, 'tab');
    else K.region(tx, ty, tw - 1, h - 3, { id: tid, cursor: 'finger', kind: 'tab', tip: it.tip || (it.cmd && C() ? C().tipOf(it.cmd, it.args) : it.label), cmd: it.cmd, args: it.args, click: () => { if (it.click) it.click(); else C().exec(/** @type {string} */ (it.cmd), it.args || {}); } });
    tx += tw;
  });
  return tx;
};

// a drag on a knob (G.knob): where it is now, 0 to 1, from T where the drag began, 160 px the whole way round; with Shift a
// tenth as fast, from where Shift went down. Null: not moved yet
K.turned = (t, my) => {
  const g = /** @type {any} */ (K.drag); if (!g) return null;
  if (!g.turn) g.turn = { t, y: g.y0, sh: K.mouse.shift };
  if (!g.moved) return null;
  const q = g.turn; if (K.mouse.shift !== q.sh) Object.assign(q, { t, y: my, sh: K.mouse.shift });
  return clamp(q.t + (q.y - my) / 160 * (q.sh ? 0.1 : 1), 0, 1);
};

// ======================================================================= number field (a spinner)
// Its value in a well, two small arrows at the right. A drag up raises it and a drag down lowers it, a pixel the same
// amount either way: from where the drag began (past a dead zone of K.FIELD_DEAD px, so a click does not move it), the
// distance floored and signed, never accumulated (shift: a fifth as fast, from where shift went down). The wheel
// steps it; an arrow steps it, and held repeats (after K.REPEAT[0] ms, every K.REPEAT[1]); a click on the value (no
// drag) types it, in the toolkit's editor (K.textField: Enter or a click away keeps it, in its range and its steps;
// Escape cancels); a double-click resets it. A field whose command cannot run now is a ghost.
// o: {label, lw, get, set, min, max, step, def, fmt, tip, col, bare (no arrows), dest, cmd, args, disabled, dim, lc}
K.FIELD_DEAD = 3;
K.REPEAT = [350, 60];
/** @param {number} st */
const decimals = st => { const m = /\.(\d+)/.exec(String(st)); return m ? m[1].length : 0; };
// what a person typed, as a number: '120', '-3.5', '1.5s' (a time, K.ms), 'L40' / 'R40' / 'C' (a pan, K.pan)
K.parseNum = (t, fmt) => {
  t = String(t).trim().toUpperCase(); if (fmt === K.pan) { if (t === 'C') return 0; const pm = /^([LR])\s*(\d+(\.\d+)?)$/.exec(t); if (pm) return (pm[1] === 'L' ? -1 : 1) * parseFloat(pm[2]); }
  const m = /[-+]?(\d+\.?\d*|\.\d+)/.exec(t); if (!m) return NaN;
  const n = parseFloat(m[0]); return fmt === K.ms && /\dS$/.test(t) && !/MS$/.test(t) ? n * 1000 : n;
};
// (docs/HIG.md 2, tabular) a named control's name is as wide as the widest name among the named controls that start at
// the same left edge, so the fields, bars and choices of a column line up whatever they are called. The widths are the
// frame before's (an immediate-mode kit cannot know the rows still to come); a column settles in one frame.
/** @type {{ of: any, was: Map<number, number>, now: Map<number, number> }} */
const LW = { of: null, was: new Map(), now: new Map() };
K.labelW = (/** @type {number} */ x, /** @type {number} */ w, /** @type {string} */ label, /** @type {number | undefined} */ lw) => {
  if (LW.of !== K.hits) { LW.of = K.hits; LW.was = LW.now; LW.now = new Map(); }
  const own = lw != null ? lw : Math.ceil(G.tw(label, 'ui')) + 6, key = Math.round(x);
  if (own > (LW.now.get(key) || 0)) LW.now.set(key, own);
  if (lw != null) return Math.max(lw, Math.ceil(G.tw(label, 'ui')) + 4); // (a width the page gave: a column it already lined up; it still counts toward its neighbours'. Never narrower than its words: the look's font may be wider)
  return Math.max(own, Math.min(LW.was.get(key) || 0, Math.max(own, Math.floor(w * 0.45)))); // (never so wide the control itself has no room: under half of it)
};
K.field = (id, x, y, w, h, /** @type {Bound<FieldOpts, 'get' | 'set' | 'min' | 'max'>} */ o) => {
  const lw = o.label ? K.labelW(x, w, o.label, o.lw) : 0, off = ghosted(o);
  if (o.label) K.label(id + '.l', x, y + h / 2, lw - 4, o.label, off ? K.GHOST.ink : mInk(o.lc || (o.dim ? 'g6' : 'ink'), 'mPanel'));
  const bx = x + lw, bw = w - lw, v = o.get(), step = o.step || 1, dec = decimals(step), range = o.max - o.min;
  /** @param {number} nv */
  const snap = nv => +clamp(Math.round(nv / step) * step, o.min, o.max).toFixed(dec);
  /** @param {number} nv */
  const set = nv => { if (!isFinite(nv)) return; nv = snap(nv); if (nv !== o.get()) o.set(nv); };
  const s = o.fmt ? o.fmt(v) : String(v);
  if (off) { K.ghostBox(bx, y, bw, h); K.label(id, bx + 4, y + h / 2, bw - 8, s, K.GHOST.ink, 'ui', o.bare ? 'center' : 'left'); return K.ghostRegion(id, x, y, w, h, o, 'field'); }
  // typed: the toolkit's editor in the well, the value as a plain number, all of it selected
  const ed = K.edit && K.edit.id === id ? K.edit : null;
  if (ed) {
    const r = K.textField(id, bx, y, bw, h, ed.o);
    r.get = o.get; r.editing = true; r.cmd = o.cmd; r.args = o.args;
    if (o.def !== undefined && K.now() - (ed.opened || 0) < 400) r.dbl = () => { K.cancelEdit(); set(/** @type {number} */ (o.def)); }; // (the second click of a double-click: the reset)
    return r;
  }
  const d = K.drag, act = K.isDrag(id) && /** @type {KitDrag} */ (d).live, up = id + '.up', dn = id + '.dn', hv = K.isHover(id) || K.isHover(up) || K.isHover(dn) || K.isDrag(id);
  K.sunken(bx, y, bw, h, act ? (o.col || (G.look === 'smooth' ? 'mAccent' : 'select')) : hv ? 'white' : 'paper');
  // o.bare: no arrows (a narrow field: the value takes the room; drag and the wheel still work)
  K.label(id, bx + (o.bare ? 3 : 4), y + h / 2, bw - (o.bare ? 6 : 15), s, act ? 'white' : mInk('ink', 'mWell'), 'ui', o.bare ? 'center' : 'left');
  const tip = destTip(o), now = K.now();
  const typeIt = () => { K.startEdit(id, { get: () => o.parse && o.fmt ? o.fmt(o.get()) : String(+(+o.get()).toFixed(dec)), set: t => set(o.parse ? o.parse(t) : K.parseNum(t, o.fmt)), upper: false, max: 12, tip: 'Type a value from ' + (o.fmt ? o.fmt(o.min) : o.min) + ' to ' + (o.fmt ? o.fmt(o.max) : o.max) + '. Enter keeps it, Escape cancels', title: o.label || '' });
    const e = /** @type {KitEdit} */ (K.edit); e.opened = K.now(); window.S88Text.selectAll(e); };
  K.destMark(o.dest, x + w - 10, y - 3);
  const main = K.region(x, y, w, h, { id, cursor: 'ns', tip, dest: o.dest, kind: 'field', get: o.get, cmd: o.cmd, args: o.args,
    down: () => { const g = /** @type {KitDrag} */ (K.drag); g.v0 = o.get(); g.ay = g.y0; g.sh = K.mouse.shift; },
    move: (mx, my) => {
      const g = /** @type {KitDrag} */ (K.drag); if (g.v0 === undefined) return;
      if (!g.live) { if (Math.abs(my - g.y0) < K.FIELD_DEAD) return; g.live = true; } // (the dead zone: a click does not move it; past it, from the press)
      if (K.mouse.shift !== g.sh) { g.sh = K.mouse.shift; g.ay = my; g.v0 = o.get(); } // (shift down or up: on from here)
      const dy = /** @type {number} */ (g.ay) - my, per = (o.pixelsPerStep ? step/o.pixelsPerStep : Math.max(step, range / 160)) * (g.sh ? 0.2 : 1), k = Math.floor(Math.abs(dy) * per / step + 1e-9);
      set(g.v0 + Math.sign(dy) * k * step);
    },
    click: (mx, my, g) => { if (g && (g.moved || g.live)) return; if (mx >= bx) typeIt(); },
    wheel: (dd, sh) => set(o.get() + dd * step * (sh || o.pixelsPerStep ? 1 : Math.max(1, Math.round(range / step / 64)))),
    dbl: o.def !== undefined ? () => { if (K.edit && K.edit.id === id) K.cancelEdit(); set(/** @type {number} */ (o.def)); } : null, def: o.def, set, min: o.min, max: o.max, step, fmt: o.fmt }); // (the first click opened the editor: the second resets, and closes it)
  if (o.bare) return main;
  // the arrows: a triangle each, up over down; a press steps, held it repeats
  const ax = bx + bw - 10, mid = y + Math.floor(h / 2);
  /** @param {string} aid @param {number} dir @param {number} ay @param {number} ah */
  const arrow = (aid, dir, ay, ah) => {
    const pr = K.isDrag(aid), ink = (dir > 0 ? v >= o.max : v <= o.min) ? 'g6' : pr ? 'white' : K.isHover(aid) ? mInk('ink', 'mWell') : mInk('g4', 'mWell');
    if (pr) G.fill(ax, ay, 9, ah, o.col || (G.look === 'smooth' ? 'mAccent' : 'select'));
    const cy = dir > 0 ? ay + ah - 4 : ay + 2;
    if (dir > 0) { G.fill(ax + 4, cy - 2, 1, 1, ink); G.fill(ax + 3, cy - 1, 3, 1, ink); G.fill(ax + 2, cy, 5, 1, ink); }
    else { G.fill(ax + 2, cy, 5, 1, ink); G.fill(ax + 3, cy + 1, 3, 1, ink); G.fill(ax + 4, cy + 2, 1, 1, ink); }
    const dr = /** @type {KitDrag} */ (d); // (pressed: it is the drag)
    if (pr && now - dr.t0 >= K.REPEAT[0] && now - (dr.rep || 0) >= K.REPEAT[1]) { dr.rep = now; set(o.get() + dir * step); }
    K.region(ax, ay, 9, ah, { id: aid, cursor: 'finger', kind: 'fieldArrow', tip: (dir > 0 ? 'Up a step' : 'Down a step') + ', held repeats', cmd: o.cmd, args: o.args, get: o.get, set, min: o.min, max: o.max,
      down: () => set(o.get() + dir * step), wheel: main.wheel, dbl: main.dbl });
  };
  arrow(up, 1, y + 1, mid - y - 1); arrow(dn, -1, mid, y + h - 1 - mid);
  return main;
};

// ======================================================================= pop-up menu
// o: {label, lw, opts: [string | {label, icon, tip, col}], get, set, def, tip, menuW, cols, ink}
K.pick = (id, x, y, w, h, /** @type {Bound<PickOpts, 'opts' | 'get' | 'set'>} */ o) => {
  const lw = o.label ? K.labelW(x, w, o.label, o.lw) : 0, off = ghosted(o);
  if (o.label) K.label(id + '.l', x, y + h / 2, lw - 4, o.label, off ? K.GHOST.ink : mInk(o.lc || 'ink', 'mPanel'));
  const bx = x + lw, bw = w - lw, v = o.get(), hv = K.isHover(id), open = K.menu && K.menu.id === id;
  const it = o.opts[v]; let lab = /** @type {string} */ (it == null ? (o.none || '—') : typeof it === 'string' ? it : it.label);
  if (off) { // a ghost: what it is now, dimmed, no menu
    K.ghostBox(bx, y, bw, h); K.label(id, bx + 5, y + h / 2, bw - 19, G.tw(lab, 'ui') > bw - 19 && o.short ? o.short(v) : lab, K.GHOST.ink, G.tw(lab, 'ui') > bw - 19 && o.short ? 'small' : 'ui'); if (bw >= 60 || !o.short) G.icon('caret', bx + bw - 13, y + (h - 12) / 2 + 1, K.GHOST.ink);
    return K.ghostRegion(id, x, y, w, h, o, 'pick');
  }
  K.bevel3(bx, y, bw, h, open, open ? (G.look === 'smooth' ? 'mAccent' : 'select') : hv ? 'g13' : 'g12');
  let tx = bx + 5;
  const pInk = open ? 'white' : mInk(o.ink || 'ink', 'mCtrl');
  if (it && typeof it !== 'string' && it.icon) { G.icon(it.icon, bx + 4, y + (h - 12) / 2, pInk, it.acc); tx += 15; }
  const narrow = !!o.short && bw < 60, room = bx + bw - (narrow ? 3 : 14) - tx;
  let lf = 'ui'; if (o.short && G.tw(lab, 'ui') > room) { lab = G.tw(lab, 'small') <= room ? lab : o.short(v); lf = 'small'; }
  K.label(id, tx, y + h / 2, bx + bw - (narrow ? 3 : 14) - tx, lab, pInk, lf);
  if (!narrow) G.icon('caret', bx + bw - 13, y + (h - 12) / 2 + 1, open ? 'white' : mInk('g3', 'mCtrl'));
  /** @param {number} i */
  const set = i => { if (i !== o.get()) o.set(i); };
  K.destMark(o.dest, x + w - 10, y - 3);
  return K.region(x, y, w, h, { id, cursor: 'finger', tip: destTip(o), dest: o.dest, kind: 'pick', opensMenu: true, get: o.get, nopts: o.opts.length, cmd: o.cmd, args: o.args,
    down: () => { if (open) { K.menu = null; return; } const g = K.groupRows(o.opts); if (!g) { K.openMenu(id, bx, y + h + 1, Math.max(bw, o.menuW || 0), o.opts, o.get(), set, o.cols, o.cmd); return; }
      K.openMenu(id, bx, y + h + 1, o.cols && o.cols > 1 && o.menuW ? o.menuW : Math.max(bw, o.menuW || 0), g.rows, g.map.indexOf(o.get()), i => { if (g.map[i] >= 0) set(g.map[i]); }, o.cols, o.cmd); },
    wheel: d => set(clamp(o.get() - d, 0, o.opts.length - 1)),
    dbl: o.def !== undefined ? () => { K.menu = null; set(/** @type {number} */ (o.def)); } : null, set });
};
// a pop-up whose options carry a group (the filter's types: section 50): the menu lists them group by group, in the order
// the groups first appear, under a heading each (a group '' has none); rows and, for each row, the option it is (-1 a heading)
K.groupRows = (/** @type {MenuOpt[]} */ opts) => {
  /** @param {MenuOpt} op */
  const gOf = op => typeof op === 'object' && op ? op.group : undefined;
  if (!opts.some(op => gOf(op))) return null;
  /** @type {string[]} */ const order = [];
  for (const op of opts) {
    const g=gOf(op)||'';
    if (order.includes(g)) continue;
    if (typeof op==='object' && op?.firstGroup) order.unshift(g);
    else order.push(g);
  }
  /** @type {MenuItem[]} */ const rows = []; /** @type {number[]} */ const map = [];
  for (const g of order) {
    if (g) { rows.push({ sep: true, label: g }); map.push(-1); }
    opts.forEach((op, i) => { if ((gOf(op) || '') === g) { rows.push(/** @type {MenuItem} */ (typeof op === 'string' ? { label: op } : op)); map.push(i); } });
  }
  return { rows, map };
};
// a menu from a button (an action list): items [{label, icon, tip, act} or {cmd, args} (a command: its label, icon
// and tooltip from the registry)]. o.cmd names the command that opens it (a 'menu.*' command: run with {open}).
K.menuButton = (id, x, y, w, h, o) => {
  const reg = o.cmd && C() ? C().get(o.cmd) : null;
  const open = () => {
    const raw = typeof o.items === 'function' ? o.items() : o.items;
    const items = raw.map(it => it && it.cmd && C() ? Object.assign(C().itemOpts(it.cmd, it.args), it) : it);
    K.openMenu(id, x, y + h + 1, Math.max(w, o.menuW || 0), items, -1, i => { const it = items[i]; if (!it) return; if (it.cmd && C()) C().exec(it.cmd, it.args); else if (it.act) it.act(); }, o.cols, o.cmd);
  };
  return K.button(id, x, y, w, h, Object.assign({}, o, {
    cmd: undefined, cmds: o.cmd ? [o.cmd] : undefined, on: (K.menu && K.menu.id === id) || !!o.on, click: null,
    tip: o.tip || (reg ? C().tipOf(/** @type {string} */ (o.cmd), o.args) : ''), icon: 'icon' in o ? o.icon : reg ? /** @type {string | undefined} */ (reg.icon) : null, label: o.label != null ? o.label : reg && reg.short ? /** @type {string} */ (reg.short) : '',
    down: () => { if (K.menu && K.menu.id === id) { K.menu = null; return; } if (reg) C().exec(/** @type {string} */ (o.cmd), Object.assign({ open }, o.args)); else open(); },
  }));
};
K.openMenu = (id, x, y, w, opts, cur, set, cols, cmd) => { K.menu = { id, x, y, w, opts, cur, set, cols, scroll: 0, cmd }; };
// A column contains indices into the original options. A repeated heading is
// the same index, so folding the list never changes a value or its callback.
/** @param {MenuItem[]} items @param {number} limit */
function menuColumns(items,limit) {
  const columns = /** @type {number[][]} */ ([[]]);
  let col=columns[0], heading=-1;
  for (let i=0;i<items.length;i++) {
    const it=items[i];
    if (it.sep) {
      heading=it.label ? i : -1;
      let end=i+1;
      while (end<items.length && !items[end].sep) end++;
      // Keep short groups whole and never leave a heading at the foot.
      if (col.length>=limit-1 || (end-i<=limit && col.length+end-i>limit)) columns.push(col=[]);
      if (!it.label && !col.length) continue;
    } else if (col.length>=limit) {
      columns.push(col=[]);
      if (heading>=0) col.push(heading);
    }
    col.push(i);
  }
  return columns;
}
/** @param {KitMenu} m @param {number} i */
function selectable(m,i) {
  const o=m.opts[i];
  return o!=null && (typeof o==='string' || (!o.sep && !o.disabled));
}
/** @param {KitMenu} m @param {number} i */
function chooseMenu(m,i) {
  if (m!==K.menu || !selectable(m,i)) return;
  K.menu=null; m.set(i); K.onEdit();
}
/** @param {KitMenu} m @param {string} key */
function menuKey(m,key) {
  if (key==='Escape') { K.menu=null; return true; }
  if (m.browser) return m.browser.key(key);
  if (!/^(Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown|Enter)$/.test(key)) return false;
  const columns=m.columns;
  if (!columns) return true;
  const at=m.focus ?? m.cur;
  if (key==='Enter') { chooseMenu(m,at); return true; }
  const enabled=columns.flat().filter(i=>selectable(m,i));
  if (!enabled.length) return true;
  const direction=/Up$|Left$/.test(key)?-1:1;
  const index=enabled.indexOf(at);
  let next=at;
  if (key==='Home' || key==='End') next=enabled[key==='Home'?0:enabled.length-1];
  else if (index<0) {
    const local=columns.slice(m.scroll,m.scroll+(m.visible||1)).flat().filter(i=>selectable(m,i));
    next=local[direction>0?0:local.length-1] ?? enabled[0];
  } else if (key==='ArrowDown'||key==='ArrowUp') next=enabled[clamp(index+direction,0,enabled.length-1)];
  else {
    const c=columns.findIndex(col=>col.includes(at)), row=columns[c].indexOf(at);
    const distance=key.startsWith('Page') ? m.visible||1 : 1;
    for (let j=clamp(c+direction*distance,0,columns.length-1);j>=0 && j<columns.length;j+=direction) {
      const col=columns[j], choices=col.filter(i=>selectable(m,i));
      if (!choices.length) continue;
      next=choices.reduce((a,b)=>Math.abs(col.indexOf(a)-row)<=Math.abs(col.indexOf(b)-row)?a:b);
      break;
    }
  }
  m.focus=next;
  const col=columns.findIndex(items=>items.includes(next));
  m.scroll=clamp(m.scroll,Math.max(0,col-(m.visible||1)+1),col);
  return true;
}
K.drawMenu = touchTop => {
  const m=K.menu; if (!m) return;
  K.overlayBegin(1);
  if (m.browser) {
    try { if (touchTop==null) m.browser.draw(); else K.menu=null; }
    finally { K.overlayBegin(0); }
    return;
  }
  const touch=touchTop!=null, font=touch?'small':'ui', available=G.W-(touch?0:8);
  const items=m.opts.map(op=>typeof op==='string'?{label:op}:op);
  const pictures=items.some(it=>it.thumbnail), art=pictures || items.some(it=>it.art), pad=art?46:items.some(it=>it.icon)?18:0;
  const rowH=touch?26:pictures?26:art?K.H+6:K.H, sb=K.SB();
  const maxRows=Math.max(2,Math.floor((G.H-(touchTop??8)-sb-4)/rowH));
  const count=Math.max(1,Math.min(items.length,m.cols||1,Math.ceil(items.length/2)));
  const rows=Math.min(!touch && items.length>maxRows ? 26 : maxRows,maxRows,Math.max(2,Math.ceil(items.length/count)));
  const columns=menuColumns(items,rows);
  let need=touch?126:m.w;
  for (const it of items) need=Math.max(need,G.tw(it.label||'',font)+18+pad+(it.swatch?16:0)+(it.hint?G.tw(it.hint,'small')+12:0));
  // Show whole columns. Never shrink all of them to force a long list to fit.
  const capacity=Math.max(1,Math.floor(available/Math.max(1,Math.ceil(need))));
  const visible=Math.min(columns.length,capacity,!touch && columns.length>capacity ? 3 : capacity);
  const cw=Math.floor(touch ? available/visible : Math.min(Math.ceil(need),available/visible));
  const overflow=columns.length>visible, w=cw*visible;
  const h=touch?G.H-touchTop:Math.max(...columns.map(col=>col.length))*rowH+4+(overflow?sb:0);
  const x=touch?0:clamp(m.x,4,G.W-w-4), y=touch?touchTop:clamp(m.y+h>G.H-4?m.y-h-22:m.y,4,G.H-4-h);
  if (!m.columns || m.visible!==visible) {
    const active=columns.findIndex(col=>col.includes(m.focus??m.cur));
    if (active>=0) m.scroll=Math.max(0,active-visible+1);
  }
  m.columns=columns; m.visible=visible; m.scroll=clamp(m.scroll,0,columns.length-visible);
  m.box={x,y,w,h};
  const sm = G.look === 'smooth';
  if (!touch && !sm) G.fill(x+4,y+4,w,h,'black');
  G.rfill(x,y,w,h,sm?4:0,sm?'mCard':'paper');
  if (!touch) G.rframe(x-1,y-1,w+2,h+2,sm?4:0,sm?'mBorderHi':'ink');
  const bg=K.region(x,y,w,h,{id:'menu.bg'});
  if (overflow) {
    const set=(/** @type {number} */ v)=>{m.scroll=v; m.focus=undefined;};
    const bar=K.scrollbar('menu.scroll',x,y+h-sb,w,sb,{axis:'x',pos:m.scroll,view:visible,total:columns.length,
      area:{x,y,w,h:h-sb},set,tip:'Scroll through columns'});
    bg.wheel=bar.wheel; bg.hwheel=bar.hwheel; bg.axis='x'; bg.tip='Scroll through columns';
    if (touch) {
      let start=0, origin=0;
      bg.down=mx=>{start=mx;origin=m.scroll;};
      bg.move=mx=>set(clamp(origin+Math.round((start-mx)/Math.min(cw,110)),0,columns.length-visible));
    }
  }
  for (let c=0;c<visible;c++) {
    const cx=x+c*cw;
    if (c) G.fill(cx,y+2,1,h-4-(overflow?sb:0),sm?'mBorder':'g9');
    columns[c+m.scroll].forEach((i,row)=>{
      const it=items[i], cy=y+2+row*rowH, mid=cy+rowH/2;
      const hv=(m.focus!=null ? m.focus===i : !touch && K.over(cx,cy,cw,rowH)) && selectable(m,i);
      if (it.sep) {
        G.fill(cx+5,mid,cw-10,1,sm?'mBorder':'g8');
        if (it.label) {
          G.fill(cx+8,cy+2,Math.min(cw-12,G.tw(it.label,'small')+8),rowH-4,sm?'mCard':'paper');
          K.elide('menu.head.'+i,cx+12,mid,cw-16,it.label,sm?'mMuted':'g5','small');
        }
        return;
      }
      if (hv || i===m.cur) G.rfill(cx+2,cy,cw-4,rowH,sm?3:0,hv?(sm?'mAccent':'select'):(sm?'mCtrlHi':'g12'));
      let tx=cx+8+pad;
      const thumb=it.thumbnail?.();
      if (thumb) {
        G.fill(cx+6,mid-11,34,22,'ink');
        G.image(thumb.canvas,cx+7,mid-10,32,20);
      } else if (it.art) { G.well(cx+5,cy+2,38,rowH-4); G.waveArt(it.art,cx+7,cy+4,34,rowH-8,hv?'white':'wellText'); }
      else if (it.icon) G.icon(it.icon,cx+6+(art?12:0),mid-6,hv?'white':it.disabled?K.GHOST.ink:mInk(it.col||'ink','mCard'),it.disabled?null:it.acc);
      if (it.swatch) { G.fill(tx,mid-5,10,10,it.swatch); G.frame(tx,mid-5,10,10,'ink'); tx+=16; }
      const room=cx+cw-tx-6, label=it.label||'';
      const hintW=it.hint?clamp(room-G.tw(label,font)-4,0,G.tw(it.hint,'small')+8):0;
      K.elide('menu:'+label,tx,mid,room-hintW,label,hv?'white':it.disabled?K.GHOST.ink:(sm?'mInk':'ink'),font);
      if (it.hint && hintW>10) K.elide('menu.h:'+i,cx+cw-hintW,mid,hintW-6,it.hint,hv?'white':(sm?'mMuted':'g6'),'small','right');
      const choose=()=>chooseMenu(m,i);
      const hit=K.region(cx,cy,cw,rowH,{id:(touch?'lo.mn.':'menu.')+i,menuItem:i,cursor:it.disabled?'arrow':'finger',
        tip:it.disabled && it.cmd && C()?C().ghostTip(it.cmd,it.args,it.tip):it.tip||label,choose,
        down:touch?undefined:choose,click:touch?(mx,my,d)=>{if(!d?.moved) choose();}:undefined,
        cmd:it.cmd||m.cmd||'menu.choose',args:it.args,disabled:!!it.disabled});
      if (overflow) hit.pass=bg;
    });
  }
  K.overlayBegin(0);
};

// ======================================================================= badges: what moves a value
K.BADGE = { M: ['t3', 'black'], L: ['rec', 'white'] };
K.BADGE_W = 9;
K.badge = (x, y, h, letter, framed) => {
  const [bg, ink] = K.BADGE[letter] || ['g4', 'white'];
  G.fill(x, y, K.BADGE_W, h, bg); if (framed) G.frame(x, y, K.BADGE_W, h, 'black');
  G.text(x + Math.round((K.BADGE_W - G.tw(letter, 'small')) / 2), y + h / 2, letter, ink, 'small');
};
K.destMark = (dest, x, y) => { if (!dest || !K.destHook || !K.destHook.routes(dest).length) return; K.badge(x, y, 9, 'M', true); };
/** @param {RouteDest | null | undefined} dest */
const routed = dest => !!(dest && K.destHook && K.destHook.routes(dest).length);

// ======================================================================= the value bar (one for the machine)
K.bar = (id, x, y, w, h, /** @type {Bound<BarOpts, 'get' | 'set' | 'min' | 'max'>} */ o) => {
  const v = o.get(), span = (o.max - o.min) || 1, step = o.step || 1, frac = /** @param {number} val */ val => clamp((val - o.min) / span, 0, 1), off = ghosted(o);
  const sm = G.look === 'smooth';
  const hv = !off && (K.isHover(id) || K.isDrag(id)), col = off ? K.GHOST.bar : o.col || K.own || (sm ? 'mAccent' : 'select');
  G.rfill(x, y, w, h, sm ? 3 : 0, sm ? 'mWell' : 'well');
  G.rframe(x, y, w, h, sm ? 3 : 0, hv ? (sm ? 'mAccentHi' : 'white') : (sm ? 'mBorder' : 'wellLine2'));
  const ix = x + 1, iw = w - 2, e = ix + iw * frac(v), zero = o.min < 0 && o.max > 0 ? 0 : o.mid ? (o.def != null ? o.def : (o.min + o.max) / 2) : o.min;
  if (zero > o.min) { const z = Math.round(ix + (iw - 1) * frac(zero)); G.rfill(Math.min(z, e), y + 1, Math.max(1, Math.abs(e - z)), h - 2, sm ? 2 : 0, col); G.fill(z, y + 1, 1, h - 2, 'wellText'); }
  else if (e > ix) G.rfill(ix, y + 1, e - ix, h - 2, sm ? 2 : 0, col);
  if (o.target != null && !off) G.fill(Math.round(ix + (iw - 3) * frac(o.target)), y + 1, 3, h - 2, 'amber');
  const lane = !!o.lane && !off, mv = routed(o.dest) && !off, bh = h - 2;
  if (lane) K.badge(ix, y + 1, bh, 'L');
  if (mv) K.badge(x + w - 1 - K.BADGE_W, y + 1, bh, 'M');
  if (o.text !== false && h >= 9) {
    const lx = x + 3 + (lane ? K.BADGE_W + 1 : 0), rx = x + w - 3 - (mv ? K.BADGE_W + 1 : 0), show = o.target != null ? o.target : v;
    let vs = w > 26 ? (o.fmt ? o.fmt(show) : String(Math.round(show))) : '', vw = vs ? Math.ceil(G.tw(vs, 'small')) + 2 : 0, lab = o.label;
    if (o.touch && lab && vs && rx - lx - vw - 3 < Math.min(G.tw(lab, 'small'), G.tw('MMMMM…', 'small'))) { if (K.isDrag(id)) lab = ''; else { vs = ''; vw = 0; } }
    const lightFill = sm && !off && isLightCol(col);
    const leftFilled = zero <= o.min ? e > lx + 12 : (e < lx + 12 && Math.round(ix + (iw - 1) * frac(zero)) > lx + 12);
    const rightFilled = zero <= o.min ? e > rx - vw + 4 : (e > rx - vw + 4 && Math.round(ix + (iw - 1) * frac(zero)) < rx - vw + 4);
    const lInk = off ? K.GHOST.ink : (lightFill && leftFilled ? 'black' : 'white');
    const vInk = off ? K.GHOST.ink : (lightFill && rightFilled ? 'black' : 'white');
    const sd = G.dot(), shadow = !off && !sm;
    if (lab) { if (shadow) K.elide(id + '.n', lx + sd, y + h / 2 + sd, rx - lx - vw - 3, lab, 'black', 'small'); K.elide(id + '.nn', lx, y + h / 2, rx - lx - vw - 3, lab, lInk, 'small'); }
    if (vs) { if (shadow) K.label(id + '.vs', rx - vw + sd, y + h / 2 + sd, vw, vs, 'black', 'small', 'right'); K.label(id + '.v', rx - vw, y + h / 2, vw, vs, vInk, 'small', 'right'); }
  }
  const [hx, hy, hw, hh] = o.hit || [x, y, w, h];
  if (off) return K.ghostRegion(id, hx, hy, hw, hh, o, o.kind || 'slider');
  const at = /** @param {number} mx */ mx => o.min + (mx - x) / w * span, hand = K.pointHands(o, at, mx => mx, w), put = hand.put, q = hand.q;
  const tip = K.movedBy(o.tip || o.label || '', o.dest && K.destHook ? K.destHook.routes(o.dest) : []);
  return K.region(hx, hy, hw, hh, { id, cursor: 'ew', kind: o.kind || 'slider', axis: o.touch ? 'x' : undefined, dest: o.dest, ownMenu: !!o.menu, cmd: o.cmd, cmds: o.cmds, args: o.args, tip, extra: o.extra,
    get: o.get, set: nv => put(q(nv), true, 'JUMP'), min: o.min, max: o.max, def: o.def, step, fmt: o.fmt,
    down: o.touch ? null : hand.down,
    move: o.touch ? mx => { const d = /** @type {KitDrag} */ (K.drag); if (!d.lock) { if (Math.abs(mx - d.x0) < 5) return; d.lock = 1; } put(q(at(mx)), false); } : hand.move,
    up: o.touch ? (mx, my, d) => { if (d && d.lock && !d.passed) put(q(at(mx)), true); } : hand.up,
    click: o.touch ? (mx, my, d) => { if (d && d.moved) return; put(q(at(mx)), true); } : null,
    wheel: hand.wheel,
    dbl: o.touch ? null : hand.dbl });
};
K.pointHands = (o, at, pos, len) => {
  const min = o.min ?? 0, max = o.max ?? 100, span = (max - min) || 1, step = o.step || 1;
  const get = o.get || (() => 0), set = o.set || (() => {});
  const q = /** @param {number} nv */ nv => clamp(Math.round(nv / step) * step, min, max);
  /** @param {number} nv @param {boolean} final @param {string} [sm] */
  const put = (nv, final, sm) => { if (K.drag) K.drag.last = nv; set(nv, final, sm); };
  /** @param {KitDrag} d @param {number} mx @param {number} my */
  const fine = (d, mx, my) => q((d.fv != null ? d.fv : get()) + (pos(mx, my) - /** @type {number} */ (d.fx)) * 0.25 * span / len);
  return { put, q,
    down: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {PointerInfo | undefined} */ e) => {
      if (e && e.button === 2 && o.menu) { K.drag = null; o.menu(mx, my); return; }
      const d = K.drag; if (!d) return;
      if (K.mouse.shift) { d.fx = pos(mx, my); d.fv = get(); } else put(q(at(mx, my)), false);
    },
    move: (/** @type {number} */ mx, /** @type {number} */ my) => {
      const d = /** @type {KitDrag} */ (K.drag);
      if (K.mouse.shift) { if (d.fx == null) { d.fx = pos(mx, my); d.fv = d.last != null ? d.last : get(); } put(fine(d, mx, my), false); } else { d.fx = null; put(q(at(mx, my)), false); }
    },
    up: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {KitDrag | undefined} */ d) => { if (!d) return; put(d.last != null ? d.last : q(at(mx, my)), true); },
    wheel: (/** @type {number} */ dd) => put(q((o.target != null ? o.target : get()) + dd * Math.max(step, Math.round(span / 64))), true, 'JUMP'),
    dbl: o.def !== undefined ? () => put(/** @type {number} */ (o.def), true) : null };
};
/** @param {{ get: () => number, set: (v: number) => void }} o @returns {(v: number) => void} */
const onChange = o => { const get = o.get, set = o.set; return nv => { if (nv !== get()) set(nv); }; };
K.onChange = /** @type {S88KitApi['onChange']} */ (onChange);

// ======================================================================= the bar-slider
K.slider = (id, x, y, w, h, /** @type {Bound<SliderOpts, 'get' | 'set' | 'min' | 'max'>} */ o) => {
  const bo = Object.assign({}, o, { set: onChange(o), kind: 'slider' });
  if (o.inside) return K.bar(id, x, y, w, h, bo);
  const lw = o.label ? K.labelW(x, w, o.label, o.lw) : 0, vw = o.vw === 0 ? 0 : (o.vw || 40), off = ghosted(o), v = o.get();
  if (o.label) K.label(id + '.l', x, y + h / 2, lw - 4, o.label, off ? K.GHOST.ink : mInk('ink', 'mPanel'));
  const sx = x + lw, sw = w - lw - (vw ? vw + 4 : 0), bh = Math.min(12, h - 2), ty = y + Math.round((h - bh) / 2);
  if (vw && o.typed && !off) typedValue(id + '.t', x + w - vw, y, vw, h, o, v);
  else if (vw) K.label(id + '.v', x + w - vw, y + h / 2, vw, o.fmt ? o.fmt(v) : String(v), off ? K.GHOST.ink : mInk('ink', 'mPanel'), 'ui', 'right');
  const region=K.bar(id, sx, ty, sw, bh, Object.assign(bo, { label: null, text: false, hit: [sx - 3, y, sw + 6, h] }));
  region.controlRect={x,y,w,h};
  return region;
};
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {Bound<SliderOpts, 'get' | 'set' | 'min' | 'max'>} o @param {number} v */
function typedValue(id, x, y, w, h, o, v) {
  if (K.edit && K.edit.id === id) { const r = K.textField(id, x, y, w, h, K.edit.o); r.cmd = o.cmd; r.args = o.args; return; }
  const hv = K.isHover(id);
  if (hv) G.rframe(x, y, w, h, G.look === 'smooth' ? 3 : 0, G.look === 'smooth' ? 'mBorderHi' : 'g8');
  K.label(id + '.v', x, y + h / 2, w - 2, o.fmt ? o.fmt(v) : String(v), mInk('ink', 'mPanel'), 'ui', 'right');
  K.region(x, y, w, h, { id, cursor: 'beam', tip: 'Type a value', cmd: o.cmd, args: o.args, get: o.get,
    click: () => { K.startEdit(id, { get: () => String(+(+o.get()).toPrecision(6)), set: t => { const n = K.parseNum(t, o.fmt) * (/\dK\s*$/i.test(t) ? 1000 : 1); if (isFinite(n)) { const q = clamp(n, o.min, o.max); if (q !== o.get()) o.set(q); } }, upper: false, max: 14, tip: 'Type a value', title: o.label || '' });
      window.S88Text.selectAll(/** @type {KitEdit} */ (K.edit)); } });
}
// (The STELLATE 88 has no knobs and no faders: every value is a bar, K.bar, or a number, K.field.)

// ======================================================================= MUTE and SOLO of a track, pad or group
// MUTE grey (a red cross on it when on), SOLO amber; ids [mute, solo], each w wide, gap apart. Its size is its
// context's: K.MS_ROW in a row of tracks, half the strip in MIX, a finger's in LO-RES (o.btn: LO.btn).
K.muteSolo = (ids, t, x, y, w, h, o = {}) => {
  const btn = o.btn || K.button, gap = o.gap != null ? o.gap : 2;
  const sz = o.iconSize ? { iconSize: o.iconSize } : {}; // (none given: the button's own)
  const args=typeof t==='number'?{t}:t;
  const group=args.g!=null, pad=args.pad!=null;
  btn(ids[0], x, y, w, h, { cmd:group?'group.mute':pad?'pad.mute':'track.mute', args, icon:'mixMute', label:'', col:'g4', ink:'white', acc:'rec', ...sz });
  btn(ids[1], x+w+gap, y, w, h, { cmd:group?'group.solo':pad?'pad.solo':'track.solo', args, icon:'mixSolo', label:'', col:'amber', ink:'ink', ...sz });
};

// ======================================================================= level meters (one for the machine)
// What a level is as a meter: K.meterLevel (the engine's level, 0..1 at full scale, times K.METER_GAIN, at most 1)
// and one ramp: green to three quarters, amber to nine tenths, red above. K.meter(x, y, w, h, raw, o): across (or
// o.up: upright), in a well; o.segs: that many segments, each lit in its place's colour (else one bar in the level's);
// o.dim: a silent track's, grey; o.bg: the well's colour; o.unlit: the colour of a segment not lit (else none).
K.METER_GAIN = 1.4;
K.meterLevel = raw => clamp((raw || 0) * K.METER_GAIN, 0, 1);
K.meterCol = f => f < 0.75 ? 'play' : f < 0.9 ? 'amber' : 'rec';
K.meter = (x, y, w, h, raw, o = {}) => {
  const f = K.meterLevel(raw), up = !!o.up, n = o.segs || 0, pad = o.pad != null ? o.pad : 1;
  G.fill(x, y, w, h, o.bg || 'well');
  const L = (up ? h : w) - 2 * pad, T = (up ? w : h) - 2 * pad;
  /** @param {number} a @param {number} b @param {Colour} c */
  const seg = (a, b, c) => { if (b <= a) return; if (up) G.fill(x + pad, y + h - pad - b, T, b - a, c); else G.fill(x + pad + a, y + pad, b - a, T, c); };
  if (!n) { seg(0, Math.round(L * f), o.dim ? 'g6' : K.meterCol(f)); return f; }
  for (let k = 0; k < n; ++k) {
    const a = Math.round(k * L / n), b = Math.round((k + 1) * L / n) - 1, lit = k / n < f;
    if (lit) seg(a, b, o.dim ? 'g6' : K.meterCol(k / n)); else if (o.unlit) seg(a, b, o.unlit);
  }
  return f;
};

// a stereo meter: the left and the right, side by side (standing, o.up) or the left above the right (lying), a pixel apart
K.meterLR = (x, y, w, h, lr, o = {}) => {
  const l = lr ? lr[0] : 0, r = lr ? lr[1] : 0;
  if (o.up) { const a = (w - 1) >> 1; K.meter(x, y, a, h, l, o); K.meter(x + w - a, y, a, h, r, o); }
  else { const a = (h - 1) >> 1; K.meter(x, y, w, a, l, o); K.meter(x, y + h - a, w, a, r, o); }
};

// ======================================================================= text: fields and areas (one editor for all)
// K.textField (one line) and K.textArea (lines, wrapped, a scroll bar when they overflow) are one editor, the model in
// ui/os/toolkit/text.js (S88Text): a click puts the caret at the character clicked (the fonts' own advances), a drag selects
// (and scrolls a field that overflows), a shift-click extends, a double-click takes a word, a triple-click the line (in
// a field, all of it). The keys are a Mac's: the arrows (shift extends), option a word, cmd the line (up and down: the
// text), Home and End, cmd-A, delete and forward delete (option: a word, cmd: to the line's start), cmd-C, X and V
// (the system's clipboard: K.clip, which the platform fills), cmd-Z and shift-cmd-Z (the typing, a word at a time),
// Return (a new line in an area, OK in a field), Escape (cancel), Tab (the next field). While a field is open it keeps
// every key: no command runs. What it keeps is set once, at OK (or a click away): one undo step of the song.
// o: {get, set, tip, max, upper, font, placeholder, ink, face, filter, allowEmpty, elide, cmd, lineH (an area's)}
const TX = window.S88Text;
/** @type {(f: FontName) => CharWidth} */
const cwOf = f => ch => G.tw(ch, f); // a character's advance (no kerning: a string's width is its characters')
/** @param {FontName} f */
const lineHOf = f => f === 'small' || f === 'label' ? 10 : f === 'title' ? 18 : f === 'big' ? 26 : 13;
/** @param {KitEdit} ed */
const layoutOf = ed => TX.layout(ed.value, ed.layW || 1e9, ed.cw || cwOf(ed.o.font || 'ui'), ed.multi, !!ed.o.code);
K.textField = (id, x, y, w, h, o) => K.textBox(id, x, y, w, h, o, false);
K.textArea = (id, x, y, w, h, o) => K.textBox(id, x, y, w, h, Object.assign({}, o, { multi: true }), true);
// the box both draw: o.editOf names the field this box shows (LO-RES's keyboard shows the field being typed in, large)
K.textBox = (id, x, y, w, h, /** @type {Bound<TextOpts, 'get' | 'set'>} */ o, multi) => {
  const eid = o.editOf || id, ed = K.edit && K.edit.id === eid ? K.edit : null, f = o.font || 'ui', cw = cwOf(f), lo = G.mode === 'lores';
  K.sunken(x, y, w, h, ed ? 'white' : o.face || (K.isHover(id) ? 'white' : 'paper'));
  if (ed) G.frame(x + 2, y + 2, w - 3, h - 3, 'selectHi');
  const val = ed ? ed.value : String(o.get() == null ? '' : o.get());
  const lh = multi ? o.lineH || lineHOf(f) : h, top = multi ? y + 3 : y, vis = multi ? Math.max(1, Math.floor((h - 5) / lh)) : 1;
  // code (o.code: SPL's editor): a gutter of line numbers, wide enough for the last
  const code = multi && o.code ? o.code : null, gw = code ? Math.max(2, String(val.split('\n').length).length) * cw('0') + 8 : 0, padX = 5 + gw;
  // the lines, at the width (narrower by a scroll bar when they overflow)
  let bw = 0, iw = w - padX - 4, lines = TX.layout(val, iw, cw, multi, !!code);
  if (multi && lines.length > vis && !(lo && o.editOf)) { bw = K.SB(); iw -= bw; lines = TX.layout(val, iw, cw, multi, !!code); }
  const texts = /** @type {Record<string, TextScroll>} */ (/** @type {unknown} */ (K.scrolls)); // (a text box's own, beside the lists')
  const sc = texts[id + ':text'] = texts[id + ':text'] || { x: 0, y: 0 };
  const maxY = Math.max(0, lines.length - vis), wide = multi ? 0 : TX.xOf(val, lines[0], val.length, cw);
  const clampS = () => { sc.y = clamp(sc.y, 0, maxY); sc.x = ed && !multi ? clamp(sc.x, 0, Math.max(0, wide - iw + 3)) : 0; };
  const x0 = () => x + padX - sc.x;
  /** @param {number} mx @param {number} my */
  const hitAt = (mx, my) => { const k = multi ? clamp(sc.y + Math.floor((my - top) / lh), 0, lines.length - 1) : 0; return TX.hitLine(val, lines[k], mx - x0(), cw); };
  if (ed) {
    ed.layW = iw; ed.cw = cw; ed.vis = vis;
    // a drag past the edge scrolls (and the selection follows), a step every 50 ms while the pointer stays out there
    if (K.drag && K.drag.h.id === id && ed.from && K.now() - (sc.t || 0) > 50) {
      const mx = K.mouse.x, my = K.mouse.y;
      const d = multi ? (my < top ? -1 : my > top + vis * lh ? 1 : 0) : (mx < x + padX ? -1 : mx > x + padX + iw ? 1 : 0);
      if (d) { sc.t = K.now(); if (multi) sc.y += d; else sc.x += d * 10; clampS(); K.textDrag(eid, hitAt, clamp(mx, x + padX, x + padX + iw), clamp(my, top, top + vis * lh - 1)); sc.c = ed.caret; sc.a = ed.anchor; sc.v = ed.value; }
    }
    // the caret moved, or the text changed: the caret in view
    if (sc.c !== ed.caret || sc.a !== ed.anchor || sc.v !== ed.value) {
      sc.c = ed.caret; sc.a = ed.anchor; sc.v = ed.value;
      if (multi) { const k = TX.lineOf(lines, ed.caret); if (k < sc.y) sc.y = k; if (k >= sc.y + vis) sc.y = k - vis + 1; }
      else { const cx = TX.xOf(val, lines[0], ed.caret, cw); if (cx - sc.x > iw - 3) sc.x = cx - iw + 3; if (cx < sc.x) sc.x = cx; }
    }
  }
  clampS();
  G.clip(x + 2, y + 2, w - 4 - bw, h - 4);
  if (!val && o.placeholder && !ed) K.label(id, x + padX, multi ? top + lh / 2 : y + h / 2, w - 10 - bw, o.placeholder, 'g7', f);
  else if (!ed && !multi) { if (o.elide) K.elide(id, x + padX, y + h / 2, w - 10, val, o.ink || 'ink', f); else K.label(id, x + padX, y + h / 2, w - 10, val, o.ink || 'ink', f); } // (a name a person chose: shortened to show, kept whole)
  else if (code) codeLines(code, val, lines, sc.y, vis, ed, x, y, w - bw, top, lh, gw, x0(), cw, f, o.ink || 'ink');
  else {
    const [a, b] = ed ? TX.range(ed) : [0, 0], ink = o.ink || 'ink';
    for (let r = 0; r < vis; ++r) {
      const k = sc.y + r; if (k >= lines.length) break;
      const L = lines[k], cy = multi ? top + r * lh + lh / 2 : y + h / 2, hy = multi ? top + r * lh : y + 3, hh = multi ? lh : h - 6;
      // what can be seen of the line (a long field: from the character at the left edge to the one past the right)
      let i0 = L.s, px = 0; if (!multi) while (i0 < L.e) { const n = TX.next(val, i0), wi = cw(val.slice(i0, n)); if (px + wi > sc.x) break; px += wi; i0 = n; }
      let i1 = L.e; if (!multi) { let qx = px; i1 = i0; while (i1 < L.e && qx < sc.x + iw + 4) { const n = TX.next(val, i1); qx += cw(val.slice(i1, n)); i1 = n; } }
      G.text(x0() + px, cy, val.slice(i0, i1), ink, f);
      // the selection: a block, the letters in it white (a line break selected: a little block past the line's end)
      if (a < b && b > L.s && a <= L.e) {
        const sa = Math.max(a, L.s), sb = Math.min(b, L.e), xa = x0() + TX.xOf(val, L, sa, cw), xb = x0() + TX.xOf(val, L, sb, cw) + (b > L.e && L.e < val.length ? 4 : 0);
        if (xb > xa) { G.fill(xa, hy, xb - xa, hh, 'select'); if (sb > sa) G.text(xa, cy, val.slice(sa, sb), 'white', f); }
      }
    }
    // the caret, blinking (steady for a moment after each key)
    if (ed && a === b && (K.now() - (ed.t || 0)) % 1000 < 550) {
      const k = TX.lineOf(lines, ed.caret), r = k - sc.y;
      if (r >= 0 && r < vis) { const cx = x0() + TX.xOf(val, lines[k], ed.caret, cw); G.fill(Math.round(cx) - (lo ? 0 : 1), multi ? top + r * lh + 1 : y + 3, lo ? 1 : 2, multi ? lh - 2 : h - 6, 'select'); }
    }
  }
  G.unclip();
  // the scroll bar (an area whose lines overflow): the machine's (K.scrollbar), a line a step; pressing it keeps typing
  let sb = null;
  if (bw) {
    const n0 = K.hits.length;
    sb = K.scrollbar(id + '.bar', x + w - 1 - bw, y + 1, bw, h - 2, { pos: sc.y, view: vis, total: lines.length, set: v => { sc.y = v; }, area: { x, y, w: w - bw - 1, h }, tip: 'Scroll the text' });
    for (let i = n0; i < K.hits.length; ++i) K.hits[i].keepEdit = true;
  }
  return K.region(x, y, w - (bw ? bw + 1 : 0), h, { id, cursor: 'beam', tip: o.tip || 'Type here', kind: 'text', cmd: o.cmd || 'text.type', keepEdit: !!o.editOf, textOpts: o.editOf ? null : o, multi, hitAt,
    wheel: multi ? (sb ? sb.wheel : () => {}) : null,
    // (LO-RES: a tap on the page's field opens the keyboard, the caret at the end; a long press puts it under the finger,
    // lo-frame.js; in the keyboard's own field a tap puts it there)
    down: (mx, my, e) => { if (lo && !o.editOf) { if (!K.edit || K.edit.id !== eid) K.startEdit(eid, o);
      if (multi && K.edit) K.edit.caret = K.edit.anchor = hitAt(mx, my);
      return; } K.textDown(eid, o.editOf && K.edit ? K.edit.o : o, multi, hitAt, mx, my, e); },
    move: lo && !o.editOf ? null : (mx, my) => K.textDrag(eid, hitAt, mx, my) }); // (LO-RES: a drag on the page's field is the page's scroll; the keyboard's field selects)
};
// a code area's lines (o.code): the gutter and its numbers, the caret's line, a marked line (an error), the selection,
// the characters in their kinds' colours, the caret, and the bracket at the caret with its partner. kinds(v): a kind a
// character (cached here by the value), inks: a colour a kind, marks: { line (from 1): colour }
/** @type {{ v: string, k: Uint8Array | null, fn: unknown }} */
const painted = { v: '', k: null, fn: null };
/** @param {NonNullable<TextOpts['code']>} code @param {string} val @param {TextLine[]} lines @param {number} sy @param {number} vis
 * @param {KitEdit | null} ed @param {number} x @param {number} y @param {number} w @param {number} top @param {number} lh @param {number} gw
 * @param {number} x0 @param {CharWidth} cw @param {FontName} f @param {Colour} ink */
function codeLines(code, val, lines, sy, vis, ed, x, y, w, top, lh, gw, x0, cw, f, ink) {
  if (painted.v !== val || painted.fn !== code.kinds || !painted.k) Object.assign(painted, { v: val, k: code.kinds ? code.kinds(val) : new Uint8Array(val.length), fn: code.kinds });
  const kinds = /** @type {Uint8Array} */ (painted.k), inks = code.inks || [], marks = code.marks || {};
  const [a, b] = ed ? TX.range(ed) : [0, 0];
  const caretLine = ed ? val.slice(0, ed.caret).split('\n').length : 0;
  G.fill(x + 2, y + 2, gw - 2, 4000, 'paper2'); G.fill(x + gw, y + 2, 1, 4000, 'g11');
  // the bracket at the caret (or before it) and its partner, strings and comments skipped
  /** @type {number[]} */ const lit = [];
  if (ed && a === b) {
    const OPEN = '([{', CLOSE = ')]}', at = [ed.caret, ed.caret - 1].find(i => i >= 0 && i < val.length && !kinds[i] && (OPEN + CLOSE).includes(val[i]));
    if (at != null) { const c = val[at], o = OPEN.indexOf(c), fwd = o >= 0, mate = fwd ? CLOSE[o] : OPEN[CLOSE.indexOf(c)]; let d = 0;
      for (let i = at; i >= 0 && i < val.length && Math.abs(i - at) < 20000; i += fwd ? 1 : -1) { if (kinds[i]) continue; if (val[i] === c) d++; else if (val[i] === mate && --d === 0) { lit.push(at, i); break; } }
      if (!lit.length) lit.push(at); }
  }
  let ln = val.slice(0, lines[sy] ? lines[sy].s : 0).split('\n').length; // (the line, from 1, of the first row shown)
  for (let r = 0; r < vis; ++r) {
    const k = sy + r; if (k >= lines.length) break;
    const L = lines[k], first = L.s === 0 || val[L.s - 1] === '\n'; if (first && r > 0) ln++;
    const hy = top + r * lh, cy = hy + lh / 2, mk = marks[ln];
    if (mk) G.fill(x + gw + 1, hy, w - gw - 3, lh, mk === 'rec' ? 'mPh' : mk);
    else if (ln === caretLine) G.fill(x + gw + 1, hy, w - gw - 3, lh, 'g13');
    if (first) { if (mk) G.fill(x + 2, hy, gw - 2, lh, mk); G.rtext(x + gw - 4, cy, String(ln), mk === 'rec' ? 'white' : mk || ln === caretLine ? 'ink' : 'g7', f); }
    // the selection under the letters
    if (a < b && b > L.s && a <= L.e) {
      const sa = Math.max(a, L.s), sb = Math.min(b, L.e), xa = x0 + TX.xOf(val, L, sa, cw), xb = x0 + TX.xOf(val, L, sb, cw) + (b > L.e && L.e < val.length ? 4 : 0);
      if (xb > xa) G.fill(xa, hy, xb - xa, lh, 'select');
    }
    // the letters, a run of one colour at a time
    let i = L.s, px = L.indent || 0;
    while (i < L.e) {
      const inSel = i >= a && i < b, kd = kinds[i]; let j = i + 1;
      while (j < L.e && kinds[j] === kd && (j >= a && j < b) === inSel && !lit.includes(j) && !lit.includes(i)) j++;
      const s = val.slice(i, j), wd = cw(s);
      if (lit.includes(i)) G.frame(x0 + px - 1, hy, wd + 2, lh, lit.length > 1 ? 'select' : 'rec');
      if (s.trim()) G.text(x0 + px, cy, s, inSel ? 'white' : inks[kd] || ink, f);
      px += wd; i = j;
    }
  }
  if (ed && a === b && (K.now() - (ed.t || 0)) % 1000 < 550) {
    const k = TX.lineOf(lines, ed.caret), r = k - sy;
    if (r >= 0 && r < vis) G.fill(Math.round(x0 + TX.xOf(val, lines[k], ed.caret, cw)) - 1, top + r * lh + 1, 2, lh - 2, 'select');
  }
}
// a press in a field: it opens (if it was not), the caret at the character pressed; the second press of a double
// click takes the word, the third the line (a field: all of it); shift extends the selection
K.textDown = (eid, /** @type {Bound<TextOpts, 'get' | 'set'>} */ o, multi, hitAt, mx, my, e = {}) => {
  if (!K.edit || K.edit.id !== eid) K.startEdit(eid, o);
  const ed = /** @type {KitEdit} */ (K.edit), i = hitAt(mx, my), now = K.now(), cl = ed.clicks;
  const n = cl && now - cl.t < 450 && Math.abs(mx - cl.x) < 5 && Math.abs(my - cl.y) < 5 ? cl.n % 3 + 1 : 1;
  ed.clicks = { n, t: now, x: mx, y: my }; ed.t = now; ed.gran = n;
  if (n === 1) { TX.goTo(ed, i, !!e.shiftKey); ed.from = [ed.anchor, ed.anchor]; }
  else { const [a, b] = n === 2 ? TX.wordAt(ed.value, i) : ed.multi ? TX.paraAt(ed.value, i) : [0, ed.value.length]; TX.select(ed, a, b); ed.from = [a, b]; }
};
// a drag from that press: the selection from where it began to here (a word or a line at a time after a double or a
// triple click)
K.textDrag = (eid, hitAt, mx, my) => {
  const ed = K.edit; if (!ed || ed.id !== eid || !ed.from) return;
  const i = hitAt(mx, my), [f0, f1] = ed.from;
  if (ed.gran === 1) { ed.anchor = f0; ed.caret = i; }
  else { const [a, b] = ed.gran === 2 ? TX.wordAt(ed.value, i) : ed.multi ? TX.paraAt(ed.value, i) : [0, ed.value.length]; if (a < f0) { ed.anchor = f1; ed.caret = a; } else { ed.anchor = f0; ed.caret = Math.max(b, f1); } }
  ed.kind = 'move'; ed.goal = null; ed.t = K.now();
};
K.startEdit = (id, /** @type {Bound<TextOpts, 'get' | 'set'>} */ o) => { const v = String(o.get() == null ? '' : o.get()); K.edit = /** @type {KitEdit} */ (Object.assign(TX.make(v, o), { id, orig: v, t: K.now() })); };
K.commitEdit = () => {
  const e = K.edit; if (!e) return; K.edit = null;
  let v = e.value; if (e.o.upper !== false) v = v.toUpperCase();
  if (v !== e.orig && (v.trim() || e.o.allowEmpty)) { e.o.set(e.o.allowEmpty ? v : v.trim()); K.onEdit(); }
};
K.cancelEdit = () => { K.edit = null; };
// Tab and shift-Tab: the next (the previous) field drawn, all of it selected; the one left is kept
K.tabField = back => {
  const ed = K.edit; if (!ed) return false;
  const cur = K.hits.find(h => h.id === ed.id && h.textOpts); if (!cur) return false;
  const seen = new Set(), fields = K.hits.filter(h => h.kind === 'text' && h.textOpts && h.layer === cur.layer && !seen.has(h.id) && seen.add(h.id)); // (a dialog's fields, not the page's under it)
  const i = fields.findIndex(h => h.id === ed.id); if (i < 0 || fields.length < 2) return false;
  const nx = fields[(i + (back ? -1 : 1) + fields.length) % fields.length];
  K.commitEdit(); K.startEdit(nx.id, /** @type {TextOpts} */ (nx.textOpts)); TX.selectAll(/** @type {KitEdit} */ (K.edit));
  return true;
};
// the clipboard: the system's when the platform gives one (K.clip.sys: {write(text), read() -> text or a Promise}: the
// browser's, the plugin's through JUCE, the native machine's through SDL), and always the machine's own copy (what a
// system that says no to a read pastes)
K.clip = { text: '', sys: null,
  write: s => { K.clip.text = s; const y = K.clip.sys; if (y && y.write) try { const p = y.write(s); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the machine's copy, then */ } },
  read: cb => { const y = K.clip.sys, own = K.clip.text; if (!y || !y.read) { cb(own); return; } let p; try { p = y.read(); } catch (e) { cb(own); return; }
    if (p && typeof /** @type {Promise<unknown>} */ (p).then === 'function') /** @type {Promise<unknown>} */ (p).then(v => cb(typeof v === 'string' ? v : own), () => cb(own)); else cb(typeof p === 'string' ? p : own); } };
K.selectedText = () => K.edit ? TX.selected(K.edit) : '';
K.typeText = s => { const ed = K.edit; if (!ed) return false; ed.t = K.now(); return TX.insert(ed, s, 'type'); }; // text from an input method (an accent, a dead key, a kana)
K.paste = s => K.pasteText(s); // (the old name: the words' paste)
K.pasteText = s => { const ed = K.edit; if (!ed) return false; ed.t = K.now(); return TX.insert(ed, s, 'paste'); };
// the editing commands (LO-RES's keys, the menu bar's Edit): selectAll, cut, copy, paste, undo, redo, left, right
K.editCmd = (name, ed = K.edit) => {
  if (!ed) return false;
  ed.t = K.now();
  const [a, b] = TX.range(ed);
  if (name === 'selectAll') TX.selectAll(ed);
  else if (name === 'copy') { if (a < b) K.clip.write(TX.selected(ed)); }
  else if (name === 'cut') { if (a < b) { K.clip.write(TX.selected(ed)); TX.erase(ed, a, b, 'cut'); } }
  else if (name === 'paste') K.clip.read(s => { if (K.edit === ed && s) { TX.insert(ed, s, 'paste'); ed.t = K.now(); } });
  else if (name === 'undo') TX.undo(ed);
  else if (name === 'redo') TX.redo(ed);
  else if (name === 'left') TX.goTo(ed, a < b ? a : TX.prev(ed.value, ed.caret), false);
  else if (name === 'right') TX.goTo(ed, a < b ? b : TX.next(ed.value, ed.caret), false);
  else return false;
  return true;
};
// a key that types a character (not a name: Enter, ArrowLeft, Dead)
/** @param {unknown} k */
const printable = k => typeof k === 'string' && k.length > 0 && [...k].length === 1 && k.charCodeAt(0) >= 32 && k !== '\u007f';
K.printable = printable;
// a key in the open field (every key: true)
K.editKey = (ed, e) => {
  const k = e.key, cmd = !!(e.metaKey || e.ctrlKey), alt = !!e.altKey, sh = !!e.shiftKey, v = ed.value, [a, b] = TX.range(ed), sel = a < b;
  ed.t = K.now();
  const lines = () => layoutOf(ed), line = () => { const ls = lines(); return ls[TX.lineOf(ls, ed.caret)]; }, cw = ed.cw || cwOf(ed.o.font || 'ui');
  switch (k) {
    case 'Enter': if (ed.multi && !cmd) { TX.insert(ed, '\n', 'type'); return true; }
      K.commitEdit(); if (K.dialog && K.dialog.enter) K.dialog.enter(); return true;
    case 'Escape': K.cancelEdit(); return true;
    case 'Tab': K.tabField(sh); return true;
    case 'Backspace': TX.del(ed, true, cmd ? 'line' : alt ? 'word' : 'char', lines()); return true;
    case 'Delete': TX.del(ed, false, cmd ? 'line' : alt ? 'word' : 'char', lines()); return true;
    case 'ArrowLeft': TX.goTo(ed, cmd ? line().s : alt ? TX.wordLeft(v, ed.caret) : sel && !sh ? a : TX.prev(v, ed.caret), sh); return true;
    case 'ArrowRight': TX.goTo(ed, cmd ? line().end : alt ? TX.wordRight(v, ed.caret) : sel && !sh ? b : TX.next(v, ed.caret), sh); return true;
    case 'ArrowUp': if (cmd || !ed.multi) TX.goTo(ed, 0, sh); else TX.vertical(ed, -1, lines(), cw, sh); return true;
    case 'ArrowDown': if (cmd || !ed.multi) TX.goTo(ed, v.length, sh); else TX.vertical(ed, 1, lines(), cw, sh); return true;
    case 'PageUp': if (ed.multi) TX.vertical(ed, -(ed.vis || 4), lines(), cw, sh); else TX.goTo(ed, 0, sh); return true;
    case 'PageDown': if (ed.multi) TX.vertical(ed, ed.vis || 4, lines(), cw, sh); else TX.goTo(ed, v.length, sh); return true;
    case 'Home': TX.goTo(ed, cmd || !ed.multi ? 0 : line().s, sh); return true;
    case 'End': TX.goTo(ed, cmd || !ed.multi ? v.length : line().end, sh); return true;
    default: break;
  }
  if (cmd) {
    const c = String(k || '').toLowerCase();
    if (c === 'a') K.editCmd('selectAll', ed); else if (c === 'c') K.editCmd('copy', ed); else if (c === 'x') K.editCmd('cut', ed); else if (c === 'v') K.editCmd('paste', ed);
    else if (c === 'z') K.editCmd(sh ? 'redo' : 'undo', ed); else if (c === 'y') K.editCmd('redo', ed);
    return true; // (every other cmd key: kept, no command runs while a field is open)
  }
  if (printable(k)) TX.insert(ed, k, 'type');
  return true; // the field keeps every other key while it is open
};
// keys while typing; returns true when used
K.key = e => {
  if (K.dialog && !K.edit && e.key === 'Escape') { K.dialog = null; return true; }
  if (K.dialog && !K.edit && e.key === 'Enter' && K.dialog.enter) { K.dialog.enter(); return true; }
  if (K.menu && menuKey(K.menu,e.key)) return true;
  // A dialog is modal: it keeps every key. A click on the dialog off its field ends the typing (K.pointerDown commits
  // the edit) but the dialog stays open, and the keys used to fall through to the machine: a name typed with a space
  // started the song (the space bar is PLAY OR STOP), its letters played notes, BACKSPACE deleted notes. Now a key
  // with the field idle goes back into the field.
  if (K.dialog && !K.edit) {
    const d = K.dialog;
    if (!d.input || !(e.key && (printable(e.key) || e.key === 'Backspace' || e.key === 'Delete' || /^Arrow|^Home$|^End$/.test(e.key))) || e.metaKey || e.ctrlKey) return true;
    dialogEdit(/** @type {InputDialog} */ (d));
  }
  const ed = K.edit;
  if (!ed && !K.menu && !K.dialog && K.cubeKey && K.cubeKey(e)) return true; // (Escape: the cube laid over the page closes, cube.js)
  if (!ed) { const f = K.focus && !K.menu && !K.dialog ? K.keyFor[K.focus] : null; return !!(f && f.hits === K.hits && f.fn(e)); } // (a control that takes keys, pressed last and drawn this frame: K.cube's arrows)
  if (ed.o && ed.o.onKey && ed.o.onKey(e, ed)) return true; // (a field that takes some keys first: the words typed above the notes)
  return K.editKey(ed, e);
};

// ======================================================================= list with a scroll bar
// o: {n, rowH, sel, draw(i, x, y, w, h, hover, selected), click(i), dbl(i), tip(i), scroll: {v}, cmd (what a row runs)}
// The scroll bar is the machine's one (K.scrollbar, below), down the right side of the well.
// The rows (their stripes, the hover and the selection, and whatever a row draws) stay inside the well: inside its
// sunken bevel's two lines (top and left: grey, black; bottom and right: white), the last row cut where the well ends.
// K.rowLint: a row's fill that would have crossed the bevel (the toolkit's own test; it should stay empty).
K.rowLint = new Map();
K.list = (id, x, y, w, h, o) => {
  const ix = x + 1, iy = y + 1, iw = w - 1, ih = h - 1; // the well's inner rect (the bevel: x - 1 and x; x + w)
  const rowH = o.rowH || 18, vis = Math.floor(ih / rowH), n = o.n, sc = o.scroll || /** @type {ListScroll} */ (K.scrolls[id] = K.scrolls[id] || { v: 0 });
  const maxS = Math.max(0, n - vis); sc.v = clamp(sc.v, 0, maxS);
  K.sunken(x - 1, y - 1, w + 2, h + 2, o.face || 'paper');
  const bw = n > vis ? K.SB() : 0, lw = iw - bw, scroll = /** @param {number} d */ d => { sc.v = clamp(sc.v - d * 3, 0, maxS); };
  K.region(ix, iy, lw, ih, { id: id + '.bgw', tip: o.bgTip || 'Scroll', wheel: scroll, click: o.bgClick || null, cmd: o.bgClick ? o.cmd : 'view.scroll' });
  G.clip(ix, iy, lw, ih);
  const fill0 = G.fill, inner = /** @type {(fx: number, fy: number, fw: number, fh: number) => boolean} */ (fx, fy, fw, fh) => fx >= ix - 0.01 && fy >= iy - 0.01 && fx + fw <= ix + lw + 0.01 && fy + fh <= iy + ih + 0.01;
  /** @param {number} fx @param {number} fy @param {number} fw @param {number} fh @param {Colour} c */
  const rowFill = (fx, fy, fw, fh, c) => { // a stripe or a highlight: the row cut to the well
    const x0 = Math.max(fx, ix), y0 = Math.max(fy, iy), x1 = Math.min(fx + fw, ix + lw), y1 = Math.min(fy + fh, iy + ih);
    if (!inner(x0, y0, x1 - x0, y1 - y0)) K.rowLint.set(id, { id, rect: [fx, fy, fw, fh], well: [ix, iy, lw, ih] });
    if (x1 > x0 && y1 > y0) fill0(x0, y0, x1 - x0, y1 - y0, c);
  };
  for (let r = 0; r < vis + 1; ++r) {
    const i = sc.v + r; if (i >= n) break;
    const ry = iy + r * rowH, hv = K.over(ix, ry, lw, Math.min(rowH, iy + ih - ry)) && (!K.menu || layer===1) && !K.dialog, sel = o.sel === i;
    if (sel) rowFill(ix, ry, lw, rowH, 'select'); else if (o.plain) { /* a page of text: no stripes, no hover */ } else if (hv) rowFill(ix, ry, lw, rowH, 'g12'); else if (i % 2) rowFill(ix, ry, lw, rowH, 'paper2');
    // what the row draws: across the row, never past the bevel at the sides (below, the clip cuts the last row)
    G.fill = (fx, fy, fw, fh, c) => { if (fx < ix - 0.01 || fx + fw > ix + lw + 0.01) K.rowLint.set(id + '.draw', { id, rect: [fx, fy, fw, fh], well: [ix, iy, lw, ih] }); return fill0(fx, fy, fw, fh, c); };
    try { o.draw(i, ix, ry, lw, rowH, hv, sel); } finally { G.fill = fill0; }
    if (ry + rowH <= iy + ih && !(o.bare && o.bare(i))) K.region(ix, ry, lw, rowH, { id: id + '.' + i, cursor: 'finger', tip: o.tip ? o.tip(i) : 'Choose', click: () => o.click && o.click(i), dbl: o.dbl ? () => /** @type {(i: number) => void} */ (o.dbl)(i) : null,
      wheel: scroll, down: o.down ? (mx, my) => /** @type {(i: number, mx: number, my: number) => void} */ (o.down)(i, mx, my) : null, cmd: o.cmd || 'list.choose', cmds: o.cmds });
  }
  G.unclip();
  if (bw) K.scrollbar(id + '.sb', ix + lw, iy, bw, ih, { pos: sc.v, view: vis, total: n, set: v => { sc.v = v; }, notch: 3, area: { x: ix, y: iy, w: lw, h: ih } });
  return sc;
};

// ======================================================================= a step grid
// K.stepGrid(id, x, y, w, h, o): o.cols steps across, o.rows lanes down, each cell a whole number of pixels (what is left
// of w and h past them is not drawn). A beat's first step is a shade lighter (o.starts: the steps of a bar a beat starts
// on; o.steps: a bar's steps), a white line between bars. o.cell(c, r) says what is in a cell: '' nothing, 'x' a hit (a
// small block), 'X' a note or an accent (the whole cell, a white line on top), '-' a note held on from the cell before
// (joined to it). o.ghost(c, r): an outline under (what a variation was made from). Drawn in o.col, the owner's colour.
// The cell under the pointer is framed. A press calls o.down(c, r, key); a drag goes on to o.drag(c, r, key) for every
// cell it passes, a column at a time (along the press's row when o.lane), and o.up() when let go; key names the gesture
// (one undo step). o.cmd or o.cmds, the commands those run; o.tip(c, r) the cell's tip, o.tipAll the grid's.
// Returns where its cells are: { x, y, w, h, cw, ch }.
K.stepGrid = (id, x, y, w, h, o) => {
  const cols = Math.max(1, o.cols), rows = Math.max(1, o.rows), cw = Math.max(2, Math.floor(w / cols)), ch = Math.max(2, Math.floor(h / rows)), gw = cw * cols, gh = ch * rows;
  const steps = o.steps || cols, starts = o.starts || [0], col = o.col || 'amber';
  G.fill(x - 1, y - 1, gw + 1, gh + 1, 'ink');
  for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) G.fill(x + c * cw, y + r * ch, cw - 1, ch - 1, starts.includes(c % steps) ? 'g5' : 'g3');
  for (let c = steps; c < cols; c += steps) G.fill(x + c * cw - 1, y, 1, gh, 'white');
  for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) {
    const cx = x + c * cw, cy = y + r * ch;
    if (o.ghost && o.ghost(c, r)) G.frame(cx, cy, cw - 1, ch - 1, 'g8');
    const v = o.cell(c, r);
    if (v === 'x') G.fill(cx + 1 + (cw > 6 ? 1 : 0), cy + 2, Math.max(1, cw - (cw > 6 ? 5 : 3)), Math.max(1, ch - 5), col);
    else if (v === 'X') { G.fill(cx, cy + 1, cw - 1, ch - 3, col); G.fill(cx, cy + 1, cw - 1, 1, 'white'); }
    else if (v === '-') G.fill(cx - 1, cy + 1, cw, ch - 3, col);
  }
  /** the cell at a point, held inside the grid @param {number} mx @param {number} my */
  const at = (mx, my) => ({ c: clamp(Math.floor((mx - x) / cw), 0, cols - 1), r: clamp(Math.floor((my - y) / ch), 0, rows - 1) });
  const over = K.over(x, y, gw, gh) ? at(K.mouse.x, K.mouse.y) : null;
  if (over) G.frame(x + over.c * cw - 1, y + over.r * ch - 1, cw + 1, ch + 1, 'white');
  K.region(x, y, gw, gh, { id, cursor: 'finger', cmd: o.cmd, cmds: o.cmds, tip: over && o.tip ? o.tip(over.c, over.r) : o.tipAll || 'Click a step',
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag), p = at(mx, my); d.sg = { c: p.c, r: p.r, key: id + ':' + d.t0 }; if (o.down) o.down(p.c, p.r, d.sg.key); },
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag), s = d && d.sg; if (!s || !o.drag) return; const p = at(mx, my), r = o.lane ? s.r : p.r;
      if (p.c === s.c && r === s.r) return;
      const by = p.c > s.c ? 1 : p.c < s.c ? -1 : 0;
      for (let c = s.c + by; by && c !== p.c; c += by) o.drag(c, r, s.key);
      o.drag(p.c, r, s.key); s.c = p.c; s.r = r; },
    up: () => { if (o.up) o.up(); } });
  return { x, y, w: gw, h: gh, cw, ch };
};

// ======================================================================= the scroll bar (one for the machine)
// Whatever scrolls (a list, the piano roll's rows and steps, the disk box, the strip of frames, LO-RES's lists) has
// this bar beside it, and no view draws a position of its own (tests/ui/scroll.js). The DMAOS bevel: a dithered well,
// a raised arrow button at each end (a black triangle on it) and a raised thumb between them, three ridges on it to
// grip; its length is the part shown of the whole. K.SB() thick, the same everywhere: 14 in HI-RES, 26 in LO-RES (a
// finger: the same bar, bigger); an arrow is square and the thumb never shorter than one. A press on an arrow moves a
// step (held, it repeats); on the well, a page towards the press (held, until the thumb gets there); a drag of the
// thumb moves with the pointer; the wheel and a trackpad move it anywhere on the bar.
// K.scrollbar(id, x, y, w, h, o): upright when h >= w, else across. o: {pos, view (how much shows), total, set(v),
// step (an arrow's: 1), page (the well's: view), notch (a wheel notch's: step), ints (whole steps: true), area (the
// rect it scrolls: the lint finds the bar of what scrolls by it; the trackpad's pixels are its pixels), cmd (what its
// parts name: view.scroll), args, tip}. Returns {wheel, hwheel} for the regions of the area itself (sb.wheel(d),
// sb.hwheel(px)), and by(n) and to(v).
K.SB = () => G.mode === 'lores' ? 26 : 14;
K.bars = []; // this frame's bars, {id, axis, x, y, w, h, area, pos, view, total} (main clears it with the regions)
K.inBar = 0; // drawing a bar (the scroll lint tells the bar's pixels from a view's)
// what scrolls with no bar, and why: a region id's pattern -> the reason (a canvas a person pans directly, whose ruler
// shows where it is). The views add theirs; the scroll lint reads it.
K.SCROLL_EXEMPT = K.SCROLL_EXEMPT || {};
/** @type {Record<string, number>} */
const sbAcc = {}; // a trackpad's pixels left over, by bar
K.scrollbar = (id, x, y, w, h, o) => {
  const up = o.axis ? o.axis === 'y' : h >= w, t = up ? w : h, L = up ? h : w, area = o.area || { x, y, w, h };
  const total = Math.max(0, o.total), view = Math.max(0, Math.min(o.view, total)), ints = o.ints !== false, max = Math.max(0, ints ? Math.ceil(total - view) : total - view); // (whole steps, part of one shown: the last step brings the end in)
  const step = o.step || 1, page = o.page || Math.max(step, view), notch = o.notch || step;
  /** @param {number} v */
  const norm = v => { v = clamp(v, 0, max); return ints ? Math.round(v) : v; };
  const pos = norm(o.pos), set = /** @param {number} v */ v => { v = norm(v); if (v !== norm(o.pos)) o.set(v); o.pos = v; };
  const cmd = o.cmd || 'view.scroll', args = o.args;
  const unitPx = ((up ? area.h : area.w) || L) / Math.max(1, view); // (a pixel of a trackpad: a pixel of the content)
  /** @type {ScrollbarHandle} */
  const sb = { by: n => set(norm(o.pos) + n), to: set, wheel: d => sb.by(-d * notch),
    hwheel: px => { const a = (sbAcc[id] || 0) + px / unitPx, n = ints ? Math.trunc(a) : a; sbAcc[id] = a - n; if (n) sb.by(n); } };
  K.bars.push({ id, axis: up ? 'y' : 'x', x, y, w, h, area, pos, view, total });
  K.inBar++;
  try {
    /** @param {number} a @param {number} b @returns {[number, number, number, number]} */
    const at = (a, b) => up ? [x, y + a, t, b] : [x + a, y, b, t]; // a span along the bar, as a rect
    const a = L < 3 * t ? Math.floor(L / 2) : t, track = L - 2 * a, now = K.now(); // (too short for a thumb: the two arrows, no more)
    G.fill(x, y, w, h, 'g11'); G.dither(...at(a, track), 'g10', 'g12');
    // held: an arrow again and again, the well a page at a time until the thumb is under the pointer
    /** @param {string} rid @param {(d: KitDrag) => void} f */
    const repeat = (rid, f) => { const d = /** @type {KitDrag} */ (K.drag); if (!K.isDrag(rid) || now - d.t0 < 350 || now - (d.rep || 0) < 60) return; d.rep = now; f(d); };
    const wheel = sb.wheel, hwheel = up ? null : sb.hwheel; // (a plain wheel moves an across bar too; shift, a trackpad: hwheel)
    // the arrows: a triangle in ink (grey at the end it cannot go past)
    /** @param {number} s @param {number} d */
    const arrow = (s, d) => {
      const aid = id + (up ? (d < 0 ? '.up' : '.dn') : (d < 0 ? '.lt' : '.rt')), pr = K.isDrag(aid), [ax, ay] = at(s, a), off = pr ? 1 : 0, can = d < 0 ? pos > 0 : pos < max;
      K.bevel3(ax + 1, ay + 1, (up ? t : a) - 2, (up ? a : t) - 2, pr, 'g12');
      const n = t >= 20 ? 5 : 4, cx = ax + Math.floor((up ? t : a) / 2) + off, cy = ay + Math.floor((up ? a : t) / 2) + off, ink = can ? 'ink' : 'g8';
      for (let i = 0; i < n; ++i) { const len = 2 * i + 1, j = d < 0 ? i - (n >> 1) : (n >> 1) - i; if (up) G.fill(cx - i, cy + j - 1, len, 1, ink); else G.fill(cx + j - 1, cy - i, 1, len, ink); }
      K.region(ax, ay, up ? t : a, up ? a : t, { id: aid, cursor: 'finger', cmd, args, sbar: id, tip: o.tip || ['Scroll up', 'Scroll down', 'Scroll left', 'Scroll right'][(up ? 0 : 2) + (d > 0 ? 1 : 0)],
        down: () => sb.by(d * step), wheel, hwheel });
      repeat(aid, () => sb.by(d * step));
    };
    arrow(0, -1); arrow(L - a, 1);
    if (track <= 0) return sb;
    // the well: a press pages towards it; the thumb: its length the part shown, dragged
    const th = max > 0 ? Math.min(track, Math.max(t, Math.round(track * view / Math.max(1, total)))) : track, tp = a + (max > 0 ? Math.round((track - th) * pos / max) : 0);
    const wid = id + '.well', tid = id + '.thumb', P = /** @type {(mx: number, my: number) => number} */ (mx, my) => (up ? my - y : mx - x);
    K.region(...at(a, track), { id: wid, cursor: 'finger', cmd, args, sbar: id, tip: o.tip || 'Scroll a page',
      down: (mx, my) => { if (max > 0) sb.by((P(mx, my) < tp ? -1 : 1) * page); }, wheel, hwheel });
    repeat(wid, d => { const p = P(d.lx, d.ly); if (p < tp) sb.by(-page); else if (p >= tp + th) sb.by(page); });
    if (max <= 0) return sb;
    const pr = K.isDrag(tid), [qx, qy, qw, qh] = at(tp, th);
    K.bevel3(qx + 1, qy + 1, qw - 2, qh - 2, false, pr || K.isHover(tid) ? 'g13' : 'g12');
    if (th >= t) for (let i = -1; i <= 1; ++i) { // the grip: three ridges across the middle (it is the thumb, not a button)
      const c = (up ? qy + qh / 2 : qx + qw / 2) + i * 3 - 1, ln = Math.round(t / 2) - 1, s0 = (up ? qx : qy) + Math.round((t - ln) / 2);
      if (up) { G.fill(s0, c, ln, 1, 'white'); G.fill(s0, c + 1, ln, 1, 'g6'); } else { G.fill(c, s0, 1, ln, 'white'); G.fill(c + 1, s0, 1, ln, 'g6'); }
    }
    K.region(qx, qy, qw, qh, { id: tid, cursor: up ? 'ns' : 'ew', axis: up ? 'y' : 'x', cmd, args, sbar: id, tip: o.tip || 'Drag to scroll',
      down: (mx, my) => { /** @type {KitDrag} */ (K.drag).grab = P(mx, my) - tp; },
      move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); set((P(mx, my) - /** @type {number} */ (d.grab) - a) / Math.max(1, track - th) * max); }, wheel, hwheel });
    return sb;
  } finally { K.inBar--; }
};


// ======================================================================= dialogs (modal; never window.prompt, alert or confirm)
// K.ask({title, text, buttons: [{label, icon, act, col}], input: {get, set, placeholder}})
/** @typedef {KitDialog & { input: DialogInput }} InputDialog */
/** @param {InputDialog} o */
const dialogEdit = o => K.startEdit('dlg.input', { get: () => o.value, set: v => { o.value = v; }, max: o.input.max || 24, upper: o.input.upper, multi: /** @type {number} */ (o.input.lines) > 1 }); // (an input of many lines: a text area, Return a new line, cmd-Return OK)
K.ask = o => { K.menu = null; K.dialog = o; if (o.input) { o.value = o.input.value || ''; dialogEdit(/** @type {InputDialog} */ (o)); } };
K.confirm = (title, text, label, act) => K.ask({ title, text, buttons: [{ label: 'CANCEL', act: () => {} }, { label, act, col: 'rec' }], enter: () => { K.dialog = null; act(); K.onEdit(); } });
K.prompt = (title, text, value, act, o = {}) => {
  /** @type {KitDialog} */
  const d = { title, text, input: { value, max: o.max || 24, upper: o.upper }, buttons: [{ label: 'CANCEL', act: () => {} }, { label: o.ok || 'OK', act: () => act(/** @type {string} */ (d.value)), col: 'select' }] };
  d.enter = () => { K.commitEdit(); const v = d.value; K.dialog = null; if (v && v.trim()) act(v.trim()); K.onEdit(); };
  K.ask(d);
};
K.drawDialog = () => {
  const d = K.dialog; if (!d) return;
  K.overlayBegin(2);
  G.dither(0, 0, G.W, G.H, 'black', null);
  const lo = G.mode === 'lores', tf = lo ? 'small' : 'ui', lh = lo ? 10 : 15; // (LO-RES: Silkscreen 8, as the rest of it)
  const inLines = /** @type {number} */ (d.input && d.input.lines); // (an input's lines: none, one or more)
  const area = d.input && inLines > 1 && typeof K.textArea === 'function', ih = area ? inLines * 15 + 10 : K.ROW, ib = d.input ? ih + 12 : 0; // (a text of many lines: the toolkit's K.textArea, when it has one)
  const w = Math.min(d.w || 420, G.W - 16), lines = (d.text ? G.wrap(d.text, w - 32, tf) : []).slice(0, lo ? Math.floor((G.H - 92 - ib) / lh) : 99), h = 40 + lines.length * lh + ib + (d.extraH || 0) + 44, x = (G.W - w) / 2, y = Math.max(2, (G.H - h) / 2 - (lo ? 0 : 40));
  K.region(0, 0, G.W, G.H, { id: 'dlg.bg' });
  const r = K.panel(x, y, w, h, d.title, { col: 'select', icon: d.icon || 'gear' });
  lines.forEach((l, i) => K.label('dlg.t' + i, r.x + 6, r.y + 8 + i * lh, r.w - 12, l, 'ink', tf));
  let by = r.y + 8 + lines.length * lh + 4;
  if (d.input) { (area ? K.textArea : K.textField)('dlg.input', r.x + 6, by, r.w - 12, ih, { get: () => d.value, set: v => { d.value = v; }, tip: d.input.tip || 'Type a name', max: d.input.max, upper: d.input.upper }); by += ib; }
  if (d.extraDraw) { d.extraDraw(r.x + 6, by, r.w - 12, d.extraH || 0, K.edit && K.edit.id === 'dlg.input' ? K.edit.value : d.value); by += d.extraH || 0; } // (what the typing makes, live: the LYRIC pop-up)
  const bs = d.buttons.length, bw = Math.min(100, Math.floor((r.w - 8 * bs) / bs)), bh = G.mode === 'lores' ? 28 : K.ROW; // (finger-sized in LO-RES)
  d.buttons.forEach((b, i) => K.button('dlg.b' + i, r.x + r.w - (bs - i) * (bw + 8) + 2, r.y + r.h - 4 - bh, bw, bh, { label: b.label, icon: b.icon, primary: b.col === 'select' || !!b.primary, ...(b.col && b.col !== 'select' ? { face: b.col, inkOff: 'white' } : {}), tip: b.tip || b.label, cmd: 'dialog.answer',
    click: () => { if (d.input) K.commitEdit(); K.dialog = null; b.act(); } }));
  K.overlayBegin(0);
};

// ======================================================================= tooltip (after half a second still)
// A control that runs a command has its docs under its tip (K.docOf: the command's arguments and the manual's words
// on it, dimmer), except the toolkit's own (a list's row, a menu's item, the scroll). While a field is typed in no
// tooltip shows, but for a control that asks (o.tipInEdit: the console's list of what a word could be).
/** @type {((cmd: string) => string) | null} */
K.docOf = null;
const PLAIN = /^(list|view|menu|text|dialog|console|lo|tip)\./;
/** the docs a region's tooltip carries under its tip @param {Region} h */
K.docLines = h => {
  if (!K.docOf || !h.cmd || h.noDoc || PLAIN.test(h.cmd)) return [];
  const d = K.docOf(h.cmd).split('\n'), tip = String(h.tip || '');
  return d.filter((l, i) => l && !(i === 0 && tip.startsWith(l.replace(/ \(.*\)$/, ''))) && !tip.includes(l));
};
K.drawTip = () => {
  const h = K.hover; if (!h || !h.tip || K.drag || K.tipHide || (K.edit && !h.tipInEdit)) return;
  if (K.now() - K.mouse.still < 500) return;
  const lines = G.wrap(h.tip, 260), n = lines.length; for (const d of K.docLines(h)) lines.push(...G.wrap(d, 260));
  const w = Math.min(280, Math.max(...lines.map(l => G.tw(l, 'ui'))) + 14), th = lines.length * 14 + 8;
  let x = K.mouse.x + 18, y = K.mouse.y + 26;
  if (x + w > G.W - 4) x = K.mouse.x - w - 8; if (y + th > G.H - 4) y = K.mouse.y - th - 8;
  const sm = G.look === 'smooth';
  if (!sm) G.fill(x + 3, y + 3, w, th, 'black');
  G.rfill(x, y, w, th, sm ? 4 : 0, sm ? 'mCard' : 'tip');
  G.rframe(x, y, w, th, sm ? 4 : 0, sm ? 'mBorderHi' : 'ink');
  lines.forEach((l, i) => G.text(x + 7, y + 4 + 7 + i * 14, l, i < n ? (sm ? 'mInk' : 'ink') : (sm ? 'mMuted' : 'g5'), 'ui'));
};

// ======================================================================= cursors: pixel art, one logical pixel a dot
K.drawCursor = () => { if (K.mouse.inside) G.pointer(K.cursor(), K.mouse.x, K.mouse.y, !!K.drag); }; // the pointers are drawn in icons.js

// ======================================================================= 8-Component Unified Library
// Every screen across PIXEL, MODERN (SMOOTH), and MOBILE (LO-RES) composes from these 8 canonical primitives:
//   1. K.Shell   2. K.Panel   3. K.Action   4. K.Segment   5. K.Value   6. K.Select   7. K.Canvas   8. K.List
K.CANONICAL = ['Shell', 'Panel', 'Action', 'Segment', 'Value', 'Select', 'Canvas', 'List'];
/** @type {((r: Rect, title: string, icon: string | null | undefined, o?: any) => Rect & { hx: number; hw: number }) | null} */
K.shellHook = null;

/** 1. Shell: unified page header bar (Icon + Noun, Segment views, max 4 actions) */
K.Shell = (/** @type {Rect} */ r, /** @type {string} */ title, /** @type {string | null | undefined} */ icon, /** @type {any} */ o = {}) => {
  if (K.shellHook) return K.shellHook(r, title, icon, o);
  return { x: r.x, y: r.y, w: r.w, h: r.h, hx: r.x, hw: r.w };
};

/** 2. Panel: ALL-CAPS noun header + optional owner colour stripe + up to 2 icon-only header actions */
K.Panel = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string | null | undefined} */ title, /** @type {any} */ o = {}) => {
  const acts = /** @type {any[]} */ ((o.actions || []).filter(Boolean)).slice(0, 2);
  const right = acts.length ? acts.length * 20 + 2 : (o.right || 0);
  const inner = K.panel(x, y, w, h, title != null ? String(title).toUpperCase() : null, Object.assign({}, o, { right }));
  if (title != null && acts.length) {
    const th = G.look === 'smooth' ? 20 : 18;
    let ax = x + w - 4;
    for (const a of acts.slice().reverse()) {
      ax -= 18;
      K.Action(a.id || ('pnl.' + title + '.' + (a.cmd || a.icon)), ax, y + Math.floor((th - 14) / 2) + 1, 18, 14,
        Object.assign({ form: 'icon', flat: true }, a));
      ax -= 2;
    }
  }
  return inner;
};

/** 3. Action: strict 3-form button grammar ('icon' | 'noun' | 'primary') — eliminates mixed NEW / ADD / + labels */
K.Action = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ o = {}) => {
  const form = o.form || (o.primary ? 'primary' : (!o.label && o.icon) ? 'icon' : 'noun');
  const opts = Object.assign({}, o);
  if (form === 'icon') { opts.label = ''; }
  else if (form === 'primary') { opts.primary = true; opts.label = String(opts.label || 'APPLY').toUpperCase(); }
  else if (opts.label) {
    // Normalize creation/verb sprawl: "ADD NEW X" / "NEW X" -> concise noun when paired with a + icon
    opts.label = String(opts.label).replace(/^ADD\s+NEW\s+/i, '').trim().toUpperCase();
  }
  return K.button(id, x, y, w, h, opts);
};

/** 4. Segment: recessed mutually-exclusive mode rail (2-5 options, all-text OR all-icon) */
K.Segment = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {SegOpts} */ o) => {
  const sm = G.look === 'smooth';
  G.rfill(x - 1, y - 1, w + 2, h + 2, sm ? 4 : 0, sm ? 'mWell' : 'g3');
  G.rframe(x - 1, y - 1, w + 2, h + 2, sm ? 4 : 0, sm ? 'mBorder' : 'ink');
  K.seg(id, x + 1, y + 1, w - 2, h - 2, Object.assign({ gap: sm ? 2 : 1 }, o));
};

/** 5. Value: 3-column tabular parameter row [LABEL] [VISUAL BAR] [CLICK-TO-TYPE VALUE] */
K.Value = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {SliderOpts} */ o) => K.slider(id, x, y, w, h, Object.assign({ typed: true }, o));

/** 6. Select: fixed-label grouped dropdown for 6+ options (or menuButton when items supplied) */
K.Select = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ o) => o.items ? K.menuButton(id, x, y, w, h, o) : K.pick(id, x, y, w, h, o);

/** 7. Canvas: uniform 1px framed interactive display well with optional bottom tool strip & top-right Expand */
K.Canvas = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ o = {}) => {
  const sm = G.look === 'smooth';
  const stripH = o.strip ? (sm ? 24 : 20) : 0, ch = Math.max(12, h - stripH);
  G.rfill(x, y, w, ch, sm ? 4 : 0, o.bg || (sm ? 'mWell' : 'well'));
  G.rframe(x, y, w, ch, sm ? 4 : 0, sm ? 'mBorder' : 'ink');
  const inner = { x: x + 2, y: y + 2, w: Math.max(0, w - 4), h: Math.max(0, ch - 4) };
  if (o.draw) o.draw(inner);
  if (o.expand) {
    K.Action(id + '.expand', x + w - 22, y + 4, 18, 14, Object.assign({ form: 'icon', icon: 'full', tip: 'Expand view' }, o.expand));
  }
  if (o.strip) {
    G.fill(x, y + ch, w, stripH, sm ? 'mPanelHi' : 'g3');
    G.fill(x, y + ch, w, 1, sm ? 'mBorder' : 'ink');
    o.strip({ x: x + 4, y: y + ch + 2, w: Math.max(0, w - 8), h: stripH - 4 });
  }
  return inner;
};

/** 8. List: canonical structured scrollable row list at consistent rhythm */
K.List = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {ListOpts} */ o) => K.list(id, x, y, w, h, Object.assign({ rowH: G.mode === 'lores' ? 28 : G.look === 'smooth' ? 24 : K.ROW }, o));

// ======================================================================= formats
K.pct = window.S88C.fmt.pct;
K.ms = window.S88C.fmt.ms;
K.pan = window.S88C.fmt.pan;
K.db = window.S88C.fmt.db;
K.signed = window.S88C.fmt.signed;
})();
