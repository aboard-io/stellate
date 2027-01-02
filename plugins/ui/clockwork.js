// Clockwork's page: the machine that the preset stands on the Room's table, in the Room's own 3D (ui/tape-room.js draws it, ui/table/stand.js
// stands its things), moved by what the engine says of each. The two host controls lie over it.
// A hand turns the view and goes nearer. What is on the table is the preset's: nothing here changes it but the host's controls.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow & PlugTableWindow} */
function ready(w) { return 'S88Page' in w && 'S88TableStand' in w; }
if (!ready(win)) throw Error('Missing the table');
const root=win;
const pg=root.S88Page, {h,icon}=root.S88Plain, T=root.S88Tabletop, V=root.S88PluginMoves;
const msg=root.S88L10n.t;
const canvas=document.createElement('canvas');
canvas.className='cw-room';
canvas.tabIndex=0;
canvas.setAttribute('role','img');
const strip=h('div',{class:'strip pl',role:'group','aria-label':pg.about.name});
const whole=h('button',{type:'button',class:'pl-b pl-q cw-whole','aria-label':msg('hud-whole-room'),title:msg('hud-whole-room'),
  onclick:()=>front(false)},icon('whole',18));
const none=h('p',{class:'cw-none',role:'status',hidden:true});
const box=h('div',{class:'cw'},canvas,none,whole,strip);
const calm=root.matchMedia('(prefers-reduced-motion: reduce)');
/** @type {PlugRoom|null} */
let room=null;
/** @type {PlugStand|null} */
let stand=null;
/** @type {PlugStood|null} */
let table=null;
const NO_TAPE={things:[],heads:[],way:[]};

// ---- what the engine says of the table: asked for at the shell's pace while it moves, and a few times a second while it stands
/** @type {PlugTableStatus|null} */
let heard=null;
let told='', asking=false, turn=0, stirred=0, last=0, view='';
const stir=()=>{stirred=performance.now();};
/** @param {boolean} sounding */
async function listen(sounding) {
  const moving=performance.now()-stirred<1000;
  if(!table || asking || document.hidden || (!moving && !sounding && ++turn%8)) return;
  asking=true;
  try {
    const text=await pg.ask('status');
    /** @type {{tabletop?:PlugTableStatus|null}|null} */
    const all=typeof text==='string' && text?JSON.parse(text):null;
    root.S88.status=all;
    heard=all?.tabletop||null;
    // (less than a two hundredth is no movement to see, as the Room has it)
    const now=heard?JSON.stringify([Object.values(heard.things||{}).map(l=>l.map(q=>Math.round(q*200))),heard.loose,heard.bodies]):'';
    if(now!==told) { told=now; stir(); }
  } catch { /* ignore malformed transient status payloads */ } finally { asking=false; }
}

// ---- the table
/** the state the song has, with the host's controls where they stand */
function read() {
  const text=pg.song.tracks[0].inserts[0].tabletop;
  if(!text) return null;
  const state=JSON.parse(text);
  pg.about.params.forEach((q,i)=>{
    const move=pg.sets(i)[0], key=move?.sub?.[0];
    if(move && key!=null) Reflect.set(state,String(key),V.value(q,move,Number(pg.p[i])));
  });
  return T.state(state);
}
function lay() {
  table=read();
  if(!room || !stand) return;
  // The dark room's own lamp, and no tape on the table.
  room.table({...NO_TAPE,light:80});
  stand.table(table);
  stir();
}
let placed=0;
/** the whole of the machine: a row of parts from in front, and a deep one from a corner, where no part hides the next. A cam works across its shaft, so it is seen from its side.
 * @param {boolean} now there at once, and not on a way there */
function front(now) {
  if(!room) return;
  const things=table?.things||[], far=(/** @type {'x'|'y'} */ k)=>Math.max(...things.map(t=>t[k]))-Math.min(...things.map(t=>t[k]));
  const yaw=things.some(t=>t.kind==='cam')?1.1:far('y')>far('x')/2?-.45:0, from={yaw,pitch:yaw?.5:.75};
  const s=room.state;
  s.shown=true;
  if(now) { s.view={...s.view,...from}; placed=performance.now(); }
  s.goal={...s.view,...from};
  room.all();
  stir();
}
function opened() {
  const name=pg.about.presets[pg.program]||pg.about.name;
  canvas.setAttribute('aria-label',name);
  strip.replaceChildren(...pg.about.params.map((q,i)=>{
    const label=pg.about.labels?.[pg.program]?.[i] || q.name;
    return pg.control(i,{label,about:label,with:{shape:'slider'}});
  }));
  heard=null; told=''; root.S88.song=pg.song; root.S88.status=null;
  lay();
  none.hidden=!!(room && table);
  canvas.hidden=whole.hidden=!none.hidden;
  none.textContent=room?msg('plugin-not-drawn'):msg('plugin-no-3d');
  if(stand && table) { stand.assemble(calm.matches); front(true); }
}

// ---- the picture: drawn while something on it moves, and for two seconds after
/** @param {number} ms */
function tick(ms) {
  if(!room || !stand || !table) return;
  const v=room.state.view;
  const now=[v.x,v.y,v.d,v.h,v.lens,v.yaw,v.pitch,canvas.clientWidth,canvas.clientHeight,root.devicePixelRatio,calm.matches].join();
  if(now!==view || room.state.goal || stand.waits || stand.assembling()) { view=now; stir(); }
  if(performance.now()-stirred>2000) { last=ms; return; }
  const dt=Math.max(0,Math.min(.1,(ms-last)/1000));
  last=ms;
  room.still(calm.matches);
  // (the things' sizes are known a moment after they are stood there: until then the view goes with them at once)
  if(performance.now()-placed<400 && room.state.goal) { room.state.view=room.state.goal; room.state.goal=null; }
  stand.now(heard,ms/1000,dt,calm.matches);
  room.draw(ms/1000);
}

// ---- a hand: round it, nearer, and along with two fingers or Shift. The page is scaled whole, so a place on it is in its own pixels
/** @type {Map<number,[number,number]>} */
const fingers=new Map();
/** @param {{clientX:number,clientY:number}} e @returns {[number,number]} */
const at=e=>{ const r=canvas.getBoundingClientRect(), z=pg.z||1; return [(e.clientX-r.left)/z,(e.clientY-r.top)/z]; };
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,at(e));
});
canvas.addEventListener('pointermove',e=>{
  const was=fingers.get(e.pointerId);
  if(!was || !room) return;
  const to=at(e), other=[...fingers].find(([id])=>id!==e.pointerId)?.[1];
  fingers.set(e.pointerId,to);
  if(other) {
    const far=(/** @type {[number,number]} */ p)=>Math.max(12,Math.hypot(p[0]-other[0],p[1]-other[1]));
    /** @param {[number,number]} p @returns {[number,number]} */
    const mid=p=>[(p[0]+other[0])/2,(p[1]+other[1])/2];
    const m=mid(to);
    room.pan(mid(was),m);
    room.pinch(m[0],m[1],far(to)/far(was),0);
  } else if(e.shiftKey || e.buttons&2) room.pan(was,to);
  else {
    const v=room.state.goal||room.state.view;
    room.turn(v.yaw-(to[0]-was[0])*.006,v.pitch+(to[1]-was[1])*.005);
  }
  stir();
});
for(const name of /** @type {const} */ (['pointerup','pointercancel','lostpointercapture']))
  canvas.addEventListener(name,e=>fingers.delete(e.pointerId));
canvas.addEventListener('dblclick',()=>front(false));
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const [x,y]=at(e);
  room?.zoom(x,y,Math.exp(-Math.max(-.9,Math.min(.9,e.deltaY*(e.ctrlKey?.012:.0028)))));
  stir();
},{passive:false});
canvas.addEventListener('keydown',e=>{
  if(!room || e.metaKey || e.ctrlKey || e.altKey) return;
  /** @type {Record<string,[number,number]>} */
  const by={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]};
  const d=by[e.key], v=room.state.goal||room.state.view;
  if(d) room.turn(v.yaw+d[0],v.pitch+d[1]);
  else if('+=-'.includes(e.key)) room.zoom(room.state.w/2,room.state.h/2,e.key==='-'?1/1.4:1.4);
  else if(e.key==='Home') front(false);
  else return;
  e.preventDefault();
  stir();
});

Object.assign(root.S88Face,{
  mount(/** @type {HTMLElement} */ el) {
    el.append(box);
    room=root.S88TapeRoom.make(canvas);
    stand=room && root.S88TableStand.make(room,T);
    // (the two controls lie along the foot of the picture, and the machine is fitted over them)
    room?.pads(24,24,24,84);
    opened();
  },
  opened,tick,
  measured(/** @type {PlugLook} */ o) { listen(o.loud>.001); },
  moved() { lay(); }
});
})(window);
