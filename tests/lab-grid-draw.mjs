// Exercise the actual cell positions, menus and joins without a browser.
// The SVG uses stand-ins for CSS layout and the live meter canvases.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {song} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
class Element {
  constructor(tag) {
    this.tag=tag;
    this.children=[];
    this.attrs={};
    this.classList={toggle(){},add(){}};
    this.dataset={};
    this.style={setProperty(k,v){this[k]=v;}};
  }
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
const {S88:M,S88Doc:D,S88C:C,S88DawEffects:F,S88Plain:P}=window;
window.S88FxFace.small=()=>null;
let menu;
P.menu=(_,list)=>{menu=list[0];};
P.closeMenu=()=>{};
const g={fxHost:()=>({id:'fx'}),color:()=>'#186186',nice:x=>x,fxName:x=>x.type,
  paint(){},act:C.exec,say:msg=>assert.fail(msg)};
const draw=()=>F.card(g,{t:0}).el.children[1];
const names=['Filterlab','Verblab','Delaylab'];
for (const phone of [false,true]) {
  global.innerWidth=phone?390:1280;
  D.load(song());
  for(const [i,c] of [0,1,6].entries()) {
    draw().children.find(el=>el.attrs['data-cell']===c).children[0].click();
    assert.equal(menu.children.length,11);
    menu.children.find(b=>b.dataset.lab===names[i].toUpperCase()).click();
  }
  draw().children.at(-1).click();
  menu.children[1].click();
  menu.children[0].children[1].click();
  assert.equal(M.song.tracks[0].joins[1].from,6);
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
    const [open,power]=tile.children;
    const layer=power?front:items;
    layer.push(`<g transform="translate(${(c-1)*pitch+6},${(r-1)*106+6})">
      <rect rx="11" width="${pitch-12}" height="94" fill="${power?'white':'url(#cut)'}" stroke="#c6ced6"/>`);

    if (power) {
      const i=names.findIndex(v=>v.toUpperCase()===open.attrs.title);
      layer.push('<g transform="translate(8,6)">'+open.children[0].innerHTML+'</g>',
        '<g transform="translate('+(pitch-35)+',8)">'+power.children[0].innerHTML+'</g>',
        `<text x="${(pitch-12)/2}" y="39" text-anchor="middle" font-family="Helvetica" font-size="12" fill="#186186">${names[i]}</text>`,
        '<path transform="translate(12,48)" d="'+['M0 6H33Q48 0 53 18T80 35','M0 36V2Q26 31 80 36','M0 36V2M18 36V9M36 36V17M54 36V24M72 36V29'][i]+'" stroke="#186186" stroke-width="2" fill="none"/>');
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
    items.push(`<circle cx="${x}" cy="${y}" r="12" fill="white" stroke="#acb7c2"/>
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
assert.ok(crossing);
crossing.click();
assert.equal(menu.children[0].children.length,2);
menu.children[0].children[1].click();
menu.children[1].children.find(b=>b.dataset.kind==='highs').click();
assert.ok(M.song.tracks[0].joins.some(j=>j.kind==='highs' && j.from===0 && j.to===6));
console.log('15 places in both orientations, ten Labs, shared room and crossing');
