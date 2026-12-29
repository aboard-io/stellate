// Exercise the actual cell positions, menus and joins without a browser.
// The SVG uses stand-ins for CSS layout and the live meter canvases.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {song} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
class Element {
  constructor(tag) {
    this.tag=tag;
    this.children=[];
    this.attrs={};
    this.classList={toggle(){},add(){},remove(){}};
    this.dataset={};
    this.style={setProperty(k,v){this[k]=v;}};
  }
  focus(){}
  remove(){}
  get lastChild(){return this.children.at(-1);}
  querySelector(){return null;}
  setAttribute(k,v){this.attrs[k]=v;}
  append(...c){this.children.push(...c);}
  replaceChildren(...c){this.children=c;}
  addEventListener(k,fn){this['on'+k]=fn;}
  click(){this.onclick({currentTarget:this});}
}
global.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),
  addEventListener(){}};
for (const file of ['kit/icons','kit/iconsvg','kit/plain','kit/fx-shapes','kit/fx-labs','kit/fx-face','daw-effects'])
  require('../ui/'+file+'.js');
window.S88Icons.take(window.S88IconSvgs);
window.S88Frames={alone:e=>e};
window.S88Hold={over(){},rests(){}};
require('../ui/music-labels.js');
require('../ui/kit/lfo-shape.js');
const {S88:M,S88Doc:D,S88C:C,S88DawEffects:F,S88Plain:P}=window;
window.S88FxFace.small=()=>null;
let menu,pop;
global.innerHeight=844;
P.menu=(_,list)=>{
  menu=list[0];
  pop=new Element("div");
  pop.isConnected=true;
  pop.offsetWidth=336;
  pop.offsetHeight=356;
  pop.classList.add=name=>{pop.sheet=name==='lg-sheet';};
  pop.getBoundingClientRect=()=>({top:pop.sheet?innerHeight-pop.offsetHeight:parseFloat(pop.style.top)});
  return pop;
};
window.addEventListener=()=>{};
P.closeMenu=()=>{};
const g={fxHost:()=>({id:'fx'}),color:()=>'#186186',nice:x=>x,fxName:x=>x.type,
  paint(){},act:C.exec,say:msg=>assert.fail(msg)};
// Synthetic tile bounds exercise placement independently of CSS. The
// Playwright test checks real layout and clipping at the same two sizes.
const draw=()=>{
  const root=F.card(g,{t:0}).el;
  root.isConnected=true;
  const field=root.children[1];
  root.querySelector=selector=>{
    const c=Number(selector.match(/"(\d+)"/)[1]);
    const tile=field.children.find(e=>e.attrs['data-cell']===c);
    const [row,col]=tile.style['grid-area'].split(' / ').map(Number);
    const left=20+(col-1)*118,top=420+(row-1)*100;
    tile.getBoundingClientRect=()=>({left,right:left+106,top,bottom:top+88});
    return tile;
  };
  field.board=root;
  return field;
};
const names=['Filterlab','Verblab','Delaylab'];
for (const phone of [false,true]) {
  global.innerWidth=phone?390:1366;
  D.load(song());
  for(const [i,c] of [0,1,6].entries()) {
    draw().children.find(el=>el.attrs['data-cell']===c).children[0].click();
    assert.equal(menu.children.length,11);
    menu.children.find(b=>b.dataset.lab===names[i].toUpperCase()).click();
  }
  // Exercise the tile's captured drag, including a drop on another Lab.
  const arrangement=draw();
  const tiles=arrangement.children.filter(e=>e.attrs.class==='lg-cell');
  const from=tiles[0].children.find(e=>e.className==='lg-open');
  const target=tiles[1];
  target.dataset.cell=String(target.attrs["data-cell"]);
  assert.equal(tiles[0].children[0].children[0].children[0],phone?'↓':'⇥');
  assert.equal(arrangement.board.children[0].children[1].children[0].tag,'i');
  arrangement.querySelectorAll=()=>tiles;
  arrangement.contains=el=>tiles.includes(el);
  document.elementFromPoint=()=>({closest:()=>target});
  global.requestAnimationFrame=()=>{};
  from.setPointerCapture=()=>{};
  from.onpointerdown({button:0,clientX:10,clientY:10});
  from.onpointermove({clientX:90,clientY:90});
  from.onpointerup({clientX:90,clientY:90});
  from.onlostpointercapture();
  assert.deepEqual(M.song.tracks[0].inserts.map(x=>x.cell),[1,0,6]);
  assert.equal(M.song.tracks[0].joins[0].from,1);
  assert.equal(M.song.tracks[0].joins[0].to,0);
  D.undo();
  arrangement.children.at(-1).click();
  assert.equal(pop.attrs.role,'dialog');
  if(phone) {
    assert.ok(pop.sheet);
    assert.ok(608+parseFloat(arrangement.board.style.translate.split(' ')[1])<=488);
  } else assert.ok(parseFloat(pop.style.left)>244);
  assert.equal(menu.children[1].attrs['aria-label'],"Reverse DELAYLAB → VERBLAB");
  menu.children[0].children[1].click();
  assert.equal(M.song.tracks[0].joins[1].from,6);
  const way=menu.children[1];
  way.click();
  assert.equal(menu.children[1].attrs['aria-label'],"Reverse VERBLAB → DELAYLAB");
  assert.equal(menu.children[1].attrs['aria-label'],menu.children[1].attrs.title);
  menu.children[1].click();
  menu.children[0].children[2].click();
  for (const [i,field] of ['level','split'].entries()) {
    menu.lastChild.children[i].click();
    const [back,length,bars,motion,rate,amount]=menu.children;
    assert.equal(back.children[0].tag,'i');
    assert.equal(motion.children[0].attrs.class,'lf-pic');
    length.put(4,'steps');
    assert.equal(bars.children.length,4);
    bars.children[2].put(33,'step');
    rate.put(.5,'speed');
    amount.put(-19,'depth');
    const j=M.song.tracks[0].joins[1];
    assert.equal(j[field+'s'][2],33);
    assert.equal(j[field+'Depth'],-19);
    assert.equal(j.rate,.5);
    length.put(0,'clear');
    assert.deepEqual(M.song.tracks[0].joins[1][field+'s'],[]);
    back.click();
  }
  menu.children[0].children[1].click();
  const field=draw(), cols=phone?3:5, rows=15/cols, pitch=phone?118:150;
  const width=cols*pitch, height=rows*106;
  const items=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" color="#186186">
    <rect width="100%" height="100%" fill="#eef0f2"/>
    <defs><linearGradient id="cut" x2="0" y2="1">
      <stop stop-color="#dae0e5"/><stop offset=".22" stop-color="#e7ebee"/>
    </linearGradient></defs>`];
  const lines=[];
  for(const line of field.children[0].children)
    lines.push(line.innerHTML.replace(/[xy][12]="[0-9.]+"/g,m=>
      m.slice(0,4)+Number(m.slice(4,-1))*(m[0]==='x'?pitch:106)+'"')
      .replace('<line ','<line stroke="#34799a" stroke-width="2" '));
  const positions=new Set();
  const front=[];
  for(const tile of field.children.filter(e=>e.attrs.class==='lg-cell')) {
    const [r,c]=tile.style['grid-area'].split(' / ').map(Number);
    assert.ok(r<=rows && c<=cols);
    positions.add(r*10+c);
    const [open,power]=tile.children.filter(e=>e.className!=="lg-start");
    const layer=power?front:items;
    layer.push(`<g transform="translate(${(c-1)*pitch+6},${(r-1)*106+6})">
      <rect rx="11" width="${pitch-12}" height="94" fill="${power?'white':'url(#cut)'}" stroke="#687985"/>`);

    if (power) {
      assert.match(open.attrs['aria-keyshortcuts'],/Alt\+ArrowRight.*Delete/);
      const i=names.findIndex(v=>v.toUpperCase()===open.attrs['aria-label']);
      layer.push('<g transform="translate(8,6)">'+open.children[0].innerHTML+'</g>',
        '<g transform="translate('+(pitch-35)+',8)">'+power.children[0].innerHTML+'</g>',
        `<text x="${(pitch-12)/2}" y="39" text-anchor="middle" font-family="Helvetica" font-size="12" fill="#186186">${names[i]}</text>`,
        '<path transform="translate(12,48)" d="'+['M0 6H33Q48 0 53 18T80 35','M0 36V2Q26 31 80 36','M0 36V2M18 36V9M36 36V17M54 36V24M72 36V29'][i]+'" stroke="#186186" stroke-width="2" fill="none"/>');
    }
    const start=tile.children.find(b=>b.className==='lg-start');
    if (start) {
      const y=74;
      layer.push(`<rect x="0" y="${y-13}" width="28" height="26" rx="8" fill="#254f62"/>
        <text x="14" y="${y+5}" text-anchor="middle" fill="white" font-size="16">${start.children[0].children[0]}</text>`);
    }
    layer.push('</g>');
  }
  items.push(...lines,...front);
  for(const end of field.children.filter(e=>e.attrs.class==='lg-end')) {
    const x=parseFloat(end.style.left)*width/100;
    const y=parseFloat(end.style.top)*height/100;
    items.push(`<text x="${Math.max(7,Math.min(width-7,x))}" y="${Math.max(12,Math.min(height-2,y+5))}"
      text-anchor="middle" fill="#186186" font-size="16">${end.children[0]}</text>`);
  }
  assert.equal(positions.size,15);
  for(const b of field.children.filter(e=>e.className==="lg-seam")) {
    const x=parseFloat(b.style.left)*width/100,y=parseFloat(b.style.top)*height/100;
    items.push(`<circle cx="${x}" cy="${y}" r="12" fill="white" stroke="#627581"/>
      <text x="${x}" y="${y+5}" text-anchor="middle" font-size="16">${b.children[0].children[0]}</text>`);
  }
  writeFileSync('build/board'+cols+'.svg',items.join('\n')+'</svg>');
}
// Both diagonals meet at one button. Selecting the second pair must
// leave the first pair unchanged.
D.load(song());
for(const cell of [0,1,5,6])
  assert.notEqual(C.exec('grid.put',{t:0,type:'FILTERLAB',cell}),false);
const seams=draw().children.filter(b=>b.className==='lg-seam');
assert.equal(seams.length,5);
const crossing=seams.find(b=>b.children[0].children[0]==='○○');
assert.equal(crossing.dataset.corner,'both');
assert.ok(!('joined' in crossing.dataset));
crossing.click();
assert.equal(menu.children[0].children.length,2);
assert.equal(menu.children[0].children[0].attrs["aria-pressed"],"true");
menu.children[0].children[1].click();
menu.children[1].children.find(b=>b.dataset.kind==='highs').click();
assert.ok(M.song.tracks[0].joins.some(j=>j.kind==='highs' && j.from===0 && j.to===6));
menu.lastChild.children[0].click();
assert.ok('joined' in draw().children.find(b=>b.dataset.corner==='both').dataset);
const [,length,,,rate]=menu.children;
D.undo();
length.put(3,'drag');
rate.put(2,'speed');
assert.ok(!M.song.tracks[0].joins.some(j=>j.kind==='highs'),'undo survives stale motion controls');
console.log('15 places in both orientations, ten Labs, shared room and crossing');

// Check the actual palette for the cutout edge, seam, Send, disabled
// steps and bypassed tile. Include the darker side of the recess.
const grid=readFileSync('ui/daw-effects.css','utf8');
const face=readFileSync('ui/kit/fx-face.css','utf8');
const light=hex=>hex.match(/../g).reduce((y,c,i)=>{
  const x=parseInt(c,16)/255;
  return y+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
},.05);
for(const css of [grid,face]) assert.match(css,/prefers-contrast:\s*more/);
for(const [css,ink,bg,min] of [[grid,'687985','dae0e5',3],[grid,'627581','ffffff',3],
    [face,'607381','edf1f4',3],[face,'364752','d8dfe4',4.5],[grid,'404d55','dce2e6',4.5]]) {
  assert.ok(css.includes('#'+ink) && (bg==='ffffff'||css.includes('#'+bg)));
  assert.ok(light(bg)/light(ink)>=min);
}

// The lanes shown on an old row use the same names and addresses as its grid.
window.S88ChordFlow=()=>({});
require('../ui/daw-rows.js');
const rows=window.S88DawRows(g);
H.write(s=>{
  s.tracks[0].inserts=['FILTERLAB','VERBLAB'].map(type=>({type}));
  delete s.tracks[0].joins;
});
const lane=param=>rows.sayLane({target:{track:0,param}});
assert.equal(lane('grid:send:1'),'VERBLAB · Send');
assert.equal(lane('grid:level:0:1'),'FILTERLAB → VERBLAB · Level');

// The fifth place down a narrow Room strip and its Mix knob clear the EQ.
window.S88DawTracks={};
require('../ui/room/synth-hand.js');
require('../ui/room/desk.js');
assert.ok(D.load(song({inserts:[M.insert({type:'FILTERLAB',cell:4})],joins:[]})));
const desk=window.S88RoomDesk, panel=desk.panel(M.song);
const controls=panel.strips[0].controls;
const eq=controls.find(q=>q.label==='Hi');
const tile=controls.filter(q=>q.command.startsWith('insert.'));
assert.equal(tile.length,2);
const {roll,y,z}=panel.pose,c=Math.cos(roll),sn=Math.sin(roll);
desk.laid.set(1,{...panel,song:M.song,body:{lies:{...panel,...panel.pose}}});
for (const q of tile) {
  assert.ok(q.z+q.r<eq.z-eq.r);
  const line={from:[q.x,y+10*c-q.z*sn,z+10*sn+q.z*c],dir:[0,-c,-sn]};
  for (const touch of [false,true]) assert.equal(desk.under({slot:1},line,touch,1000)?.p,q);
}
