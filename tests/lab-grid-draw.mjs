// Exercise the actual cell positions, menus and joins without a browser.
// The SVG uses stand-ins for CSS layout and the live meter canvases.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {song} from '../tools/turns.mjs';
/**
 * @typedef {{ boot(): { ready: Promise<unknown>; write(fn: (s: DrawSong) => void): void } }} HeadlessModule
 * @typedef {{ type: string; cell?: number }} DrawInsert
 * @typedef {{
 *   from: number; to: number; kind?: string; rate?: number;
 *   levels?: number[]; levelDepth?: number; splits?: number[]; splitDepth?: number;
 * }} DrawJoin
 * @typedef {{ inserts: DrawInsert[]; joins?: DrawJoin[] }} DrawTrack
 * @typedef {{ tracks: DrawTrack[] }} DrawSong
 * @typedef {{ label: string; command: string; x: number; z: number; r: number }} DeskControl
 * @typedef {{ pose: { roll: number; y: number; z: number }; strips: { controls: DeskControl[] }[] }} DeskPanel
 * @typedef {{
 *   S88: { song: DrawSong; insert(o: { type: string; cell?: number }): DrawInsert };
 *   S88Doc: { load(s: object): boolean; undo(): void };
 *   S88C: { exec(id: string, args: object): unknown };
 *   S88DawEffects: { card(g: object, at: { t: number }): { el: Element } };
 *   S88Plain: { menu: (a: unknown, list: Element[]) => Element; closeMenu: () => void };
 *   S88Icons: { take(svgs: unknown): void };
 *   S88IconSvgs: unknown;
 *   S88FxFace: { small: () => null };
 * }} DrawWindow
 * @typedef {{ S88DawRows: (g: object) => { sayLane(arg: { target: { track: number; param: string } }): string } }} RowsWindow
 * @typedef {{
 *   S88RoomDesk: {
 *     panel(s: DrawSong): DeskPanel;
 *     laid: Map<number, object>;
 *     under(slot: { slot: number }, line: { from: number[]; dir: number[] }, touch: boolean, t: number): { p: DeskControl } | null | undefined;
 *   };
 * }} DeskWindow
 */

/** @typedef {{ ready: Promise<unknown>; write(fn: (s: DrawSong) => void): void }} HeadlessHandle */
/** @param {unknown} v @returns {asserts v is HeadlessHandle} */
function assertHeadlessHandle(v) { assert.ok(typeof v==='object' && v!==null && 'ready' in v && 'write' in v); }
/** @param {unknown} w @returns {asserts w is DrawWindow} */
function assertDrawWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w && 'S88Doc' in w && 'S88C' in w && 'S88DawEffects' in w && 'S88Plain' in w && 'S88Icons' in w && 'S88IconSvgs' in w && 'S88FxFace' in w);
}
/** @param {unknown} w @returns {asserts w is RowsWindow} */
function assertRowsWindow(w) { assert.ok(typeof w==='object' && w!==null && 'S88DawRows' in w); }
/** @param {unknown} w @returns {asserts w is DeskWindow} */
function assertDeskWindow(w) { assert.ok(typeof w==='object' && w!==null && 'S88RoomDesk' in w); }

const require=createRequire(import.meta.url);
/** @type {unknown} */
const headless=require('./headless.js');
assert.ok(typeof headless==='object' && headless!==null && 'boot' in headless && typeof headless.boot==='function');
/** @type {unknown} */
const H=headless.boot();
assertHeadlessHandle(H);
await H.ready;

class MockStyle {
  top='';
  left='';
  translate='';
  'grid-area'='';
  /** @param {string} k @param {string} v */
  setProperty(k,v){ Object.assign(this,{[k]:v}); }
}

class Element {
  /** @param {string} tag */
  constructor(tag) {
    this.tag=tag;
    /** @type {(Element | string)[]} */
    this.children=[];
    /** @type {Record<string, string | number>} */
    this.attrs={};
    this.classList={
      toggle(){},
      /** @param {string} [_name] */
      add(_name){},
      remove(){}
    };
    /** @type {Record<string, string>} */
    this.dataset={};
    this.style=new MockStyle();
    this.isConnected=false;
    this.offsetWidth=0;
    this.offsetHeight=0;
    this.sheet=false;
    this.className='';
    this.innerHTML='';
    /** @type {Element | undefined} */
    this.board=undefined;
    /** @type {(ev: { currentTarget: Element }) => void} */
    this.onclick=()=>{};
    /** @type {(ev: object) => void} */
    this.onpointerdown=()=>{};
    /** @type {(ev: object) => void} */
    this.onpointermove=()=>{};
    /** @type {(ev: object) => void} */
    this.onpointerup=()=>{};
    /** @type {() => void} */
    this.onlostpointercapture=()=>{};
    /** @type {(v: number, reason: string) => void} */
    this.put=()=>{};
    /** @type {(id?: number) => void} */
    this.setPointerCapture=()=>{};
    /** @type {() => { top: number; left?: number; right?: number; bottom?: number }} */
    this.getBoundingClientRect=()=>({top:0});
    /** @type {(sel?: string) => Element[]} */
    this.querySelectorAll=()=>[];
    /** @type {(el: Element) => boolean} */
    this.contains=()=>false;
  }
  focus(){}
  remove(){}
  get lastChild(){return this.children.at(-1);}
  /** @param {string} _selector @returns {Element | null} */
  querySelector(_selector){return null;}
  /** @param {string} k @param {string | number} v */
  setAttribute(k,v){this.attrs[k]=v;}
  /** @param {...(Element | string)} c */
  append(...c){this.children.push(...c);}
  /** @param {...(Element | string)} c */
  replaceChildren(...c){this.children=c;}
  /** @param {string} k @param {(...args: never[]) => unknown} fn */
  addEventListener(k,fn){Object.assign(this,{['on'+k]:fn});}
  click(){this.onclick({currentTarget:this});}
}
/** @param {unknown} v @returns {v is Element} */
const isEl=v=>v instanceof Element;
/** @param {Element | undefined} el @param {number} i @returns {Element} */
const kid=(el,i)=>{
  assert.ok(el);
  const c=i<0?el.children.at(i):el.children[i];
  assert.ok(c instanceof Element);
  return c;
};

const doc={
  /** @param {string} t */
  createElement:t=>new Element(t),
  /** @param {string} _ @param {string} t */
  createElementNS:(_,t)=>new Element(t),
  addEventListener(){},
  /** @type {() => { closest: () => Element }} */
  elementFromPoint:()=>({closest:()=>new Element('div')}),
};
Object.assign(global,{document:doc,Node:Element,innerHeight:844});
for (const file of ['kit/icons','kit/iconsvg','kit/plain','kit/fx-shapes','kit/widgets','kit/fx-labs','kit/fx-face','daw-effects'])
  require('../ui/'+file+'.js');
Object.assign(window,{
  S88Frames:{alone:(/** @type {unknown} */ e)=>e},
  S88Hold:{
    /** @param {Element} el @param {(ev: object) => void} down */
    over(el,down){el.onpointerdown=down;},
    /** @param {{currentTarget: Element}} ev @param {{move(ev: object): void, end(ev: object): void}} drag */
    start(ev,drag){
      ev.currentTarget.onpointermove=drag.move;
      ev.currentTarget.onpointerup=drag.end;
    },
    rests(){}
  },
});
require('../ui/music-labels.js');
require('../ui/kit/lfo-shape.js');
require('../ui/surface-kit.js');
/** @type {unknown} */
const win=window;
assertDrawWindow(win);
win.S88Icons.take(win.S88IconSvgs);
const {S88:M,S88Doc:D,S88C:C,S88DawEffects:F,S88Plain:P}=win;
win.S88FxFace.small=()=>null;
/** @type {Element | undefined} */
let menu;
/** @type {Element | undefined} */
let pop;
P.menu=(_,list)=>{
  const m=list[0];
  assert.ok(m);
  menu=m;
  const p=new Element("div");
  pop=p;
  p.isConnected=true;
  p.offsetWidth=336;
  p.offsetHeight=356;
  p.classList.add=name=>{p.sheet=name==='lg-sheet';};
  p.getBoundingClientRect=()=>({top:p.sheet?innerHeight-p.offsetHeight:parseFloat(p.style.top)});
  return p;
};
window.addEventListener=()=>{};
P.closeMenu=()=>{};
const g={
  fxHost:()=>({id:'fx'}),
  color:()=>'#186186',
  /** @param {string} x */
  nice:x=>x,
  /** @param {{ type: string }} x */
  fxName:x=>x.type,
  paint(){},
  act:C.exec,
  /** @param {string} msg */
  say:msg=>assert.fail(msg)
};
// Synthetic tile bounds exercise placement independently of CSS. The
// Playwright test checks real layout and clipping at the same two sizes.
const draw=()=>{
  const root=F.card(g,{t:0}).el;
  root.isConnected=true;
  const field=kid(root,1);
  root.querySelector=selector=>{
    const m=selector.match(/"(\d+)"/);
    assert.ok(m);
    const c=Number(m[1]);
    const tile=field.children.filter(isEl).find(e=>e.attrs['data-cell']===c);
    assert.ok(tile);
    const [row=0,col=0]=tile.style['grid-area'].split(' / ').map(Number);
    const left=20+(col-1)*118,top=420+(row-1)*100;
    tile.getBoundingClientRect=()=>({left,right:left+106,top,bottom:top+88});
    return tile;
  };
  field.board=root;
  return field;
};
const names=['Filterlab','Verblab','Delaylab'];
for (const phone of [false,true]) {
  Object.assign(global,{innerWidth:phone?390:1366});
  D.load(song());
  for(const [i,c] of [0,1,6].entries()) {
    const cellEl=draw().children.filter(isEl).find(el=>el.attrs['data-cell']===c);
    kid(cellEl,0).click();
    assert.ok(menu);
    assert.equal(menu.children.length,11);
    const looplab=menu.children.filter(isEl).find(b=>b.dataset.lab==='LOOPLAB');
    assert.ok(looplab);
    assert.match(kid(looplab,0).innerHTML,/<svg/);
    assert.match(String(looplab.attrs.title),/four loops/i);
    assert.equal(looplab.attrs['aria-description'],looplab.attrs.title);
    const labName=names[i];
    assert.ok(labName);
    const btn=menu.children.filter(isEl).find(b=>b.dataset.lab===labName.toUpperCase());
    assert.ok(btn);
    btn.click();
  }
  // Exercise the tile's captured drag, including a drop on another Lab.
  const arrangement=draw();
  const tiles=arrangement.children.filter(isEl).filter(e=>e.attrs.class==='lg-cell');
  const t0=tiles[0], t1=tiles[1];
  assert.ok(t0 && t1);
  const from=t0.children.filter(isEl).find(e=>e.className==='lg-open');
  assert.ok(from);
  const target=t1;
  target.dataset.cell=String(target.attrs["data-cell"]);
  assert.equal(kid(kid(t0,0),0).children[0],phone?'↓':'⇥');
  assert.equal(kid(kid(kid(arrangement.board,0),1),0).tag,'i');
  arrangement.querySelectorAll=()=>tiles;
  arrangement.contains=el=>tiles.includes(el);
  doc.elementFromPoint=()=>({closest:()=>target});
  Object.assign(global,{requestAnimationFrame:()=>{}});
  from.setPointerCapture=()=>{};
  from.onpointerdown({currentTarget:from,button:0,clientX:10,clientY:10});
  from.onpointermove({clientX:90,clientY:90});
  from.onpointerup({clientX:90,clientY:90});
  from.onlostpointercapture();
  const tr0=M.song.tracks[0];
  assert.ok(tr0 && tr0.joins?.[0]);
  assert.deepEqual(tr0.inserts.map(x=>x.cell),[1,0,6]);
  assert.equal(tr0.joins[0].from,1);
  assert.equal(tr0.joins[0].to,0);
  D.undo();
  kid(arrangement,-1).click();
  assert.ok(pop && menu && arrangement.board);
  assert.equal(pop.attrs.role,'dialog');
  if(phone) {
    assert.ok(pop.sheet);
    const ty=arrangement.board.style.translate.split(' ')[1];
    assert.ok(ty!==undefined && 608+parseFloat(ty)<=488);
  } else assert.ok(parseFloat(pop.style.left)>244);
  assert.equal(kid(menu,1).attrs['aria-label'],"Reverse DELAYLAB → VERBLAB");
  kid(kid(menu,0),1).click();
  assert.equal(M.song.tracks[0]?.joins?.[1]?.from,6);
  const way=kid(menu,1);
  way.click();
  assert.equal(kid(menu,1).attrs['aria-label'],"Reverse VERBLAB → DELAYLAB");
  assert.equal(kid(menu,1).attrs['aria-label'],kid(menu,1).attrs.title);
  kid(menu,1).click();
  kid(kid(menu,0),2).click();
  for (const [i,fieldName] of /** @type {const} */ (['level','split']).entries()) {
    kid(kid(menu,-1),i).click();
    const back=kid(menu,0), length=kid(menu,1), bars=kid(menu,2), motion=kid(menu,3), rate=kid(menu,4), amount=kid(menu,5);
    assert.equal(kid(back,0).tag,'i');
    assert.equal(kid(motion,0).attrs.class,'lf-pic');
    length.put(4,'steps');
    assert.equal(bars.children.length,4);
    kid(bars,2).put(33,'step');
    rate.put(.5,'speed');
    amount.put(-19,'depth');
    /** @type {DrawJoin | undefined} */
    const j=M.song.tracks[0]?.joins?.[1];
    assert.ok(j);
    assert.equal((fieldName==='level'?j.levels:j.splits)?.[2],33);
    assert.equal(fieldName==='level'?j.levelDepth:j.splitDepth,-19);
    assert.equal(j.rate,.5);
    length.put(0,'clear');
    /** @type {DrawJoin | undefined} */
    const j2=M.song.tracks[0]?.joins?.[1];
    assert.ok(j2);
    assert.deepEqual(fieldName==='level'?j2.levels:j2.splits,[]);
    back.click();
  }
  kid(kid(menu,0),1).click();
  const field=draw(), cols=phone?3:5, rows=15/cols, pitch=phone?118:150;
  const width=cols*pitch, height=rows*106;
  const items=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" color="#186186">
    <rect width="100%" height="100%" fill="#eef0f2"/>
    <defs><linearGradient id="cut" x2="0" y2="1">
      <stop stop-color="#dae0e5"/><stop offset=".22" stop-color="#e7ebee"/>
    </linearGradient></defs>`];
  const lines=[];
  for(const line of kid(field,0).children.filter(isEl))
    lines.push(line.innerHTML.replace(/[xy][12]="[0-9.]+"/g,m=>
      m.slice(0,4)+Number(m.slice(4,-1))*(m[0]==='x'?pitch:106)+'"')
      .replace('<line ','<line stroke="#34799a" stroke-width="2" '));
  const positions=new Set();
  /** @type {string[]} */
  const front=[];
  for(const tile of field.children.filter(isEl).filter(e=>e.attrs.class==='lg-cell')) {
    const [r=0,c=0]=tile.style['grid-area'].split(' / ').map(Number);
    assert.ok(r<=rows && c<=cols);
    positions.add(r*10+c);
    const open=tile.children.filter(isEl).find(e=>e.className==='lg-open');
    const power=tile.children.filter(isEl).find(e=>e.className==='lg-power');
    assert.equal(!!open,!!power);
    const layer=power?front:items;
    layer.push(`<g transform="translate(${(c-1)*pitch+6},${(r-1)*106+6})">
      <rect rx="11" width="${pitch-12}" height="94" fill="${power?'white':'url(#cut)'}" stroke="#687985"/>`);

    if (power && open) {
      assert.match(String(open.attrs['aria-keyshortcuts']),/Alt\+ArrowRight.*Delete/);
      const i=names.findIndex(v=>v.toUpperCase()===open.attrs['aria-label']);
      layer.push('<g transform="translate(8,6)">'+kid(open,0).innerHTML+'</g>',
        '<g transform="translate('+(pitch-35)+',8)">'+kid(power,0).innerHTML+'</g>',
        `<text x="${(pitch-12)/2}" y="39" text-anchor="middle" font-family="Helvetica" font-size="12" fill="#186186">${names[i]}</text>`,
        '<path transform="translate(12,48)" d="'+['M0 6H33Q48 0 53 18T80 35','M0 36V2Q26 31 80 36','M0 36V2M18 36V9M36 36V17M54 36V24M72 36V29'][i]+'" stroke="#186186" stroke-width="2" fill="none"/>');
    }
    const start=tile.children.filter(isEl).find(b=>b.className==='lg-start');
    if (start) {
      const y=74;
      layer.push(`<rect x="0" y="${y-13}" width="28" height="26" rx="8" fill="#254f62"/>
        <text x="14" y="${y+5}" text-anchor="middle" fill="white" font-size="16">${kid(start,0).children[0]}</text>`);
    }
    layer.push('</g>');
  }
  items.push(...lines,...front);
  for(const end of field.children.filter(isEl).filter(e=>e.attrs.class==='lg-end')) {
    const x=parseFloat(end.style.left)*width/100;
    const y=parseFloat(end.style.top)*height/100;
    items.push(`<text x="${Math.max(7,Math.min(width-7,x))}" y="${Math.max(12,Math.min(height-2,y+5))}"
      text-anchor="middle" fill="#186186" font-size="16">${end.children[0]}</text>`);
  }
  assert.equal(positions.size,15);
  for(const b of field.children.filter(isEl).filter(e=>e.className==="lg-seam")) {
    const x=parseFloat(b.style.left)*width/100,y=parseFloat(b.style.top)*height/100;
    items.push(`<circle cx="${x}" cy="${y}" r="12" fill="white" stroke="#627581"/>
      <text x="${x}" y="${y+5}" text-anchor="middle" font-size="16">${kid(b,0).children[0]}</text>`);
  }
  writeFileSync('build/board'+cols+'.svg',items.join('\n')+'</svg>');
}
// Both diagonals meet at one button. Selecting the second pair must
// leave the first pair unchanged.
D.load(song());
for(const cell of [0,1,5,6])
  assert.notEqual(C.exec('grid.put',{t:0,type:'FILTERLAB',cell}),false);
const seams=draw().children.filter(isEl).filter(b=>b.className==='lg-seam');
assert.equal(seams.length,5);
const crossing=seams.find(b=>kid(b,0).children[0]==='○○');
assert.ok(crossing);
assert.equal(crossing.dataset.corner,'both');
assert.ok(!('joined' in crossing.dataset));
crossing.click();
assert.ok(menu);
assert.equal(kid(menu,0).children.length,2);
assert.equal(kid(kid(menu,0),0).attrs["aria-pressed"],"true");
kid(kid(menu,0),1).click();
const highsBtn=kid(menu,1).children.filter(isEl).find(b=>b.dataset.kind==='highs');
assert.ok(highsBtn);
highsBtn.click();
assert.ok(M.song.tracks[0]?.joins?.some(j=>j.kind==='highs' && j.from===0 && j.to===6));
kid(kid(menu,-1),0).click();
const crossedAfter=draw().children.filter(isEl).find(b=>b.dataset.corner==='both');
assert.ok(crossedAfter && 'joined' in crossedAfter.dataset);
const length=kid(menu,1), rate=kid(menu,4);
D.undo();
length.put(3,'drag');
rate.put(2,'speed');
assert.ok(!M.song.tracks[0]?.joins?.some(j=>j.kind==='highs'),'undo survives stale motion controls');
console.log('15 places in both orientations, ten Labs, shared room and crossing');

// Check the actual palette for the cutout edge, seam, Send, disabled
// steps and bypassed tile. Include the darker side of the recess.
const grid=readFileSync('ui/daw-effects.css','utf8');
const face=readFileSync('ui/kit/fx-face.css','utf8');
/** @param {string} hex */
const light=hex=>(hex.match(/../g)||[]).reduce((y,c,i)=>{
  const x=parseInt(c,16)/255;
  return y+([.2126,.7152,.0722][i]??0)*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
},.05);
for(const css of [grid,face]) assert.match(css,/prefers-contrast:\s*more/);
/** @type {readonly [string, string, string, number][]} */
const contrasts=[[grid,'687985','dae0e5',3],[grid,'627581','ffffff',3],
  [face,'607381','edf1f4',3],[face,'364752','d8dfe4',4.5],[grid,'404d55','dce2e6',4.5]];
for(const [css,ink,bg,min] of contrasts) {
  assert.ok(css.includes('#'+ink) && (bg==='ffffff'||css.includes('#'+bg)));
  assert.ok(light(bg)/light(ink)>=min);
}

// The lanes shown on an old row use the same names and addresses as its grid.
Object.assign(window,{S88ChordFlow:()=>({})});
require('../ui/daw-rows.js');
assertRowsWindow(win);
const rows=win.S88DawRows(g);
H.write(s=>{
  const tr=s.tracks[0];
  assert.ok(tr);
  tr.inserts=['FILTERLAB','VERBLAB'].map(type=>({type}));
  delete tr.joins;
});
/** @param {string} param */
const lane=param=>rows.sayLane({target:{track:0,param}});
assert.equal(lane('grid:send:1'),'VERBLAB · Send');
assert.equal(lane('grid:level:0:1'),'FILTERLAB → VERBLAB · Level');

// The fifth place down a narrow Room strip and its Mix knob clear the EQ.
Object.assign(window,{S88DawTracks:{}});
require('../ui/room/synth-hand.js');
require('../ui/room/desk.js');
assertDeskWindow(win);
assert.ok(D.load(song({inserts:[M.insert({type:'FILTERLAB',cell:4})],joins:[]})));
const desk=win.S88RoomDesk, panel=desk.panel(M.song);
const strip0=panel.strips[0];
assert.ok(strip0);
const controls=strip0.controls;
const eq=controls.find(q=>q.label==='Hi');
assert.ok(eq);
const tile=controls.filter(q=>q.command.startsWith('insert.'));
assert.equal(tile.length,2);
const {roll,y,z}=panel.pose,c=Math.cos(roll),sn=Math.sin(roll);
desk.laid.set(1,{...panel,song:M.song,body:{lies:{...panel,...panel.pose}}});
for (const q of tile) {
  assert.ok(q.z+q.r<eq.z-eq.r);
  const line={from:[q.x,y+10*c-q.z*sn,z+10*sn+q.z*c],dir:[0,-c,-sn]};
  for (const touch of [false,true]) assert.equal(desk.under({slot:1},line,touch,1000)?.p,q);
}
