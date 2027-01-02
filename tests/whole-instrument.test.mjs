// Actual dock, grid, ranges, gestures and history. Supply only the boxes a
// browser would measure (the desktop library takes 253 px in desk-now).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { panelPhotographs } from '../tools/shelf_catalog.mjs';
import { glass } from './gestures/glass.mjs';
import { A, Doc, M, O } from './hosts-kit.mjs';
import * as kit from '../kits/instrument-kit/index.mjs';

const sheet = readFileSync('ui/kit/model-pictures.css','utf8');
/** @param {number} screen @param {number} height @param {string} id @param {boolean} [pad] @param {boolean} [live] */
function open(screen, height, id, pad=false, live=false) {
  const entry = kit.instrumentRegistry[id];
  assert.ok(entry);
  const song = M.initSong(1), tr = song.tracks[0];
  const patch = M.patch({instrument:kit.createInstrument(entry.spec)});
  if (live) {
    Object.assign(patch.mod[0],{src:2,dst:'OP A TABLE X',amt:20});
    Object.assign(patch.mod[1],{src:1,dst:'OP A TABLE Z',amt:20});
    patch.lfo[0].shape=2;
  }
  if (pad) { patch.name='PAD ONE'; tr.mode=3; tr.kit=[M.patch({}),patch]; }
  else tr.patch=patch;
  assert.ok(Doc.load(song));
  const phone = screen <= 820, width = phone ? screen : screen - 253;
  const dock = phone ? height-140 : Math.round(height*.44);
  const unit = phone ? 45 : 36, side = phone ? 12 : 18;
  /** @type {(rows:{contentRect:{width:number,height:number}}[])=>void} */
  let size = () => assert.fail('no portrait');
  const observers=new Set(), removals=new Set();
  const page = glass(['ui/kit/hold.js','ui/kit/plain.js','ui/kit/controls.js','ui/instrument-photos.js',
    'ui/kit/model-pictures.js','ui/kit/model-lab.js','ui/mod-table.js','ui/mod-live.js','ui/daw-grid.js','ui/instrument-name.js','ui/daw-devices.js'], {
    innerWidth:screen, innerHeight:height, S88:M, S88Doc:Doc, S88App:A, S88C:Reflect.get(window,'S88C'), S88Ops:O,S88Schema:Reflect.get(window,'S88Schema'),
    S88InstrumentKit:kit, S88Instruments:{of:()=>null}, S88Hosts:{at:()=>null}, S88D:{filterCurve:()=>()=>.5}, S88L10n:{t:String,fromKey:String,number:String},
    S88SynthIcons:{of:()=>({id:'keys',name:'Keys'})}, S88DawRacks:()=>({card:()=>null}),
    S88DawMixing:()=>({}), S88DawTracks:{isLevel:()=>false},
    S88Frames:{alone:(/** @type {HTMLElement} */ el)=>el,each(){}},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    ResizeObserver:class {
      /** @param {typeof size} fn */
      constructor(fn) { size=fn; }
      observe() { observers.add(this); }
      disconnect() { observers.delete(this); }
    },
    MutationObserver:class {
      /** @param {()=>void} fn */
      constructor(fn) { this.check=fn; }
      observe() { removals.add(this.check); }
      disconnect() { removals.delete(this.check); }
    },
    getComputedStyle:()=>({paddingTop:'3',paddingBottom:String(side),paddingLeft:String(side),paddingRight:String(side),
      getPropertyValue:(/** @type {string} */ prop)=>prop==='--unit'?String(unit):'6'})
  });
  const {win,root}=page;
  Reflect.set(win,'KeyboardEvent',Reflect.get(win,'Event'));
  const grid=Reflect.get(win,'S88DawGrid')({U:{open:new Set()}});
  /** @type {HTMLElement[]} */
  const made=[];
  const device=Reflect.get(win,'S88DawDevices')({
    U:{t:0,pad:1,open:new Set()},TR:{midiInto:()=>-1},nice:String,tint:String,color:String,
    edit:A.editBy, soundCards:()=>[], Z:{instrument:()=>[],mountPictures(){}},
    K(/** @type {string} */ label,/** @type {string[]} */ path,/** @type {object} */ options) {
      const bar=Reflect.get(win,'S88Controls').control({label,id:path.join('.'),k:path.at(-1),...options});
      made.push(bar);
      return bar;
    },
    D:{lay(/** @type {HTMLElement} */ el,/** @type {object[]} */ cards,/** @type {object} */ opts) {
      Object.assign(el,{clientWidth:width,clientHeight:dock});
      return grid.lay(el,cards,opts);
    }}
  });
  device.draw(root);
  const body=root.querySelector('.grid-lay'), img=root.querySelector('.mp-portrait img');
  assert.ok(body && img);
  assert.equal(body.classList.contains('phone'),phone);
  assert.equal(img.getAttribute('src'),'kit/shelf/inst-'+id+'.webp');
  assert.equal(img.getAttribute('loading'),'lazy');
  assert.equal(root.querySelector('.g-more'),null);
  assert.ok(root.querySelector('[data-k="all"]'));
  const bars=root.querySelectorAll('.rg'), grips=root.querySelectorAll('.ml-grip');
  assert.equal(bars.length,8);
  assert.equal(grips.length,8);
  assert.equal(root.querySelectorAll('.g-sec').length,1);
  const inner=width-2*side-24, rows=4;
  if (phone) assert.ok(root.querySelector('.g-in.down'));
  else { assert.ok(body.classList.contains('rows')); assert.equal(body.style.gridTemplateColumns,''); } // (a row has the whole width)
  const wide=sheet.match(/g-body \{ flex: 1 1 (\d+)%/);
  const narrow=sheet.match(/g-body \{ flex-basis: (\d+)%/);
  assert.ok(wide && narrow);
  const w=phone?inner:(inner-12)*Number((inner<960?narrow:wide)[1])/100;
  const h=phone?w*.625+88:dock-3-side-24-54;
  const controls=phone?inner:inner-w-12;
  assert.ok(controls>=320 && (phone || rows*unit+18<=h));
  assert.equal(Number(root.querySelector('.rg-pile').style.getPropertyValue('--rows')),4);
  size([{contentRect:{width:w,height:h}}]);
  const iw=parseFloat(img.style.width), ih=parseFloat(img.style.height);
  assert.ok(iw>0 && ih>0 && Math.abs(iw/ih-1.6)<1e-6);
  assert.ok(Math.abs(iw+2*parseFloat(img.style.left)-w)<1e-6);
  assert.ok(Math.abs(ih+2*parseFloat(img.style.top)-h)<1e-6);
  assert.ok(iw<=w+.01 && ih<=h+.01);
  if(phone) assert.equal(iw,w);
  console.log(screen,height,'image',iw,ih,'controls',controls,rows);
  return {...page,observers,removals,bars,grips,size,img,w,ih,redraw:()=>{made.length=0; device.draw(root); return made;}};
}

test('whole dock at three sizes and after enlarging',()=>{
  assert.match(sheet,/object-fit: contain/);
  assert.match(sheet,/height: calc\(62.5cqw \+ 88px\)/);
  assert.match(sheet,/grid-template-rows: repeat\(4, minmax\(var\(--unit\), 1fr\)\)/);
  assert.match(sheet,/width: 44px; height: 44px/);
  assert.match(sheet,/grid-template-columns: repeat\(2,minmax\(0,1fr\)\)/);
  const desk=open(1440,900,'concert-grand');
  desk.size([{contentRect:{width:desk.w,height:680}}]);
  assert.ok(parseFloat(desk.img.style.height)>desk.ih);
  open(1024,768,'trumpet');
  open(390,844,'harpsichord');
});

test('all 44 px targets stay apart and off the image at both limits',()=>{
  const {win}=open(1440,900,'concert-grand');
  const pictures=Reflect.get(win,'S88ModelPictures');
  for(const [w,h] of [[610,297],[342,302],[350,240],[960,720],[500,120]]) {
    assert.ok(w && h);
    const box=pictures.layout(w,h,8);
    for(let i=0;i<8;i++) for(const a of [0,1]) {
      const [x,y]=box.at(i,a);
      assert.ok(x+22<=w-44 || y+22<=h-44,'corner switch');
      assert.ok(x>=22 && x<=w-22 && y>=22 && y<=h-22);
      assert.ok(x+22<=box.left+.01 || x-22>=w-box.left-.01 || y+22<=box.top+.01 || y-22>=h-box.top-.01);
      for(let j=0;j<i;j++) for(const b of [0,1]) {
        const [u,v]=box.at(j,b);
        assert.ok(Math.max(Math.abs(x-u),Math.abs(y-v))>=43.999);
      }
    }
  }
  const plain=pictures.portrait({src:'still.webp'},'Still',[]);
  assert.equal(plain.querySelector('.ml-grip'),null);
  plain.querySelector('img').dispatchEvent(new (Reflect.get(win,'Event'))('error'));
  assert.equal(plain.textContent,'Still');
});

test('the selected pad and the piano use their own paths, live readings and one undo',()=>{
  for(const pad of [false,true]) {
    const {hand,key,bars,grips,img}=open(390,844,pad?'taiko':'concert-grand',pad);
    if(pad) assert.equal(img.getAttribute('alt'),'PAD ONE');
    const bar=bars[0], grip=grips[0];
    assert.equal(grip.getAttribute('aria-label'),bar.getAttribute('aria-label'));
    assert.ok(bar.dataset.k.startsWith(pad?'tracks.0.kit.1.instrument.controls.':'tracks.0.patch.instrument.controls.'));
    const before=JSON.stringify(M.song), depth=Doc.history.length, v=bar.stands();
    hand().down(grip,10,20).move(18,20).move(32,20).move(44,20).up();
    assert.ok(bar.stands()>v);
    assert.equal(Number(grip.getAttribute('aria-valuenow')),bar.stands());
    assert.equal(Doc.history.length,depth+1);
    assert.notEqual(JSON.stringify(M.song),before);
    Doc.undo();
    assert.equal(JSON.stringify(M.song),before);
    bar.sees(v);
    grip.focus(); key('End');
    assert.equal(bar.stands(),Number(grip.getAttribute('aria-valuemax')));
    bar.focus(); key('Home');
    assert.equal(grip.getAttribute('aria-valuenow'),bar.getAttribute('aria-valuemin'));
    bar.sees(v);
    assert.equal(Number(grip.getAttribute('aria-valuenow')),v);
    const start=grip.style.left;
    bar.modulated(.9,[.2,.9]);
    assert.notEqual(grip.style.left,start);
    bar.modulated(null,[.1,.7]);
    assert.equal(grip.style.left,start);
    assert.ok(grip.classList.contains('routed'));
    assert.equal(bar.stands(),v);
  }
});

test('ModLive carries the real LFO marker and envelope bounds to the picture',()=>{
  const {win,wait,bars,grips}=open(390,844,'concert-grand',false,true);
  const before=JSON.stringify(M.song), start=grips[0].style.left;
  Reflect.get(win,'S88ModLive').start({U:{t:0,pad:0}});
  wait(20);
  for (const i of [0,1]) {
    const band=bars[i].querySelector('.mv-far');
    assert.equal(Reflect.get(win,'S88ModLive').moved(bars[i].dataset.k).read(),bars[i].stands());
    assert.ok(band && grips[i].classList.contains('routed'));
    assert.equal(Number(grips[i].style.getPropertyValue('--hi')).toFixed(4),band.style.getPropertyValue('--b'));
  }
  assert.notEqual(grips[0].style.left,start);
  assert.equal(JSON.stringify(M.song),before);
});

test('every non-seed instrument supplies a whole body and eight working settings',()=>{
  const {win}=open(390,844,'concert-grand');
  const pictures=Reflect.get(win,'S88ModelPictures');
  let total=0;
  for(const [id,entry] of Object.entries(kit.instrumentRegistry)) {
    if(entry.seed) continue;
    const patch=M.patch({instrument:kit.createInstrument(entry.spec)});
    const picture=pictures.photo(undefined,patch);
    assert.equal(picture?.id,id);
    assert.equal(picture.points.length,4);
    const settings=kit.instrumentPanel(patch);
    assert.equal(settings.length,8,id);
    assert.ok(settings.every(x=>!x.reason && x.binding.max>x.binding.min),id);
    total++;
  }
  assert.equal(total,170);
  assert.equal(pictures.photo({type:'OSC',wave:0}),null);
});

test('stock model kits resolve the selected pad after rendering, even with a shared wave number',()=>{
  const {win}=open(390,844,'taiko',true);
  const pictures=Reflect.get(win,'S88ModelPictures');
  const models=[...panelPhotographs()].filter(([,a])=>a.startsWith('room/model-panel/'));
  Reflect.set(win,'S88InstrumentPhotos',models.map(([id])=>id.slice(5)));
  const kits=JSON.parse(readFileSync('ui/presets/kits.json','utf8'));
  const found=new Map();
  for(const bank of kits) if(bank.name.endsWith(', model')) for(const patch of bank.kit) {
    const photo=pictures.photo(patch.ops[0],patch);
    assert.ok(photo,patch.name);
    found.set(patch.name,photo.id);
  }
  assert.equal(found.get('ROOM KICK'),'room-kick');
  assert.equal(found.get('JAZZ SNARE'),'jazz-snare');
  assert.equal(found.get('CONGA SLAP'),'conga');
  assert.equal(found.get('BONGO'),'bongo');
});

test('Play mounts eight live grips and follows changes from the host',()=>{
  const {win,root,key,hand}=open(1440,900,'concert-grand');
  const spec=kit.instrumentRegistry['concert-grand']?.spec;
  assert.ok(spec);
  const values=kit.createInstrument(spec).controls;
  const lab=Reflect.get(win,'S88ModelLab').face({spec,state:{mode:'play'},values,t:String,
    change(/** @type {string} */ k,/** @type {number} */ v){Reflect.set(values,k,v);}});
  root.replaceChildren(lab);
  const grips=root.querySelectorAll('.mp-portrait .ml-grip');
  assert.equal(grips.length,8);
  assert.equal(root.querySelectorAll('.ml-detail .rg').length,8);
  lab.sync({...values,hardness:34});
  assert.equal(grips[0].getAttribute('aria-valuenow'),'34');
  grips[0].focus(); key('ArrowUp');
  assert.equal(values.hardness,35);
  const drag=hand().down(grips[0],0,0).move(.01,.01);
  assert.ok(grips[0].classList.contains('mp-lit'));
  drag.up();
  assert.ok(!grips[0].classList.contains('mp-lit'));
});

test('rest, pointer, keyboard and the corner switch leave handles accessible throughout',()=>{
  const {root,grips,bars,win,redraw}=open(390,844,'concert-grand');
  const box=root.querySelector('.mp-portrait'), pin=box.querySelector('.mp-pin');
  const opened=()=>box.classList.contains('mp-open');
  assert.equal(opened(),false);
  assert.match(sheet,/\.mp-portrait :is\(line, \.ml-grip, \.mp-point\) \{ opacity: 0; pointer-events: none/);
  assert.match(sheet,/@media \(prefers-reduced-motion: no-preference\)\s*\{[^}]*transition: opacity/);
  assert.equal(box.querySelector('.mp-lit'),null);
  for(const grip of grips) {
    assert.equal(grip.getAttribute('role'),'slider');
    assert.equal(grip.getAttribute('tabindex'),'0');
    assert.equal(grip.getAttribute('aria-hidden'),null);
    for(const part of ['i','.mp-label']) assert.equal(grip.querySelector(part).getAttribute('aria-hidden'),'true');
    assert.equal(grip.querySelector('.mp-label').textContent,grip.getAttribute('aria-label'));
  }
  const Event=Reflect.get(win,'Event');
  box.dispatchEvent(new Event('pointerenter',{pointerType:'mouse'}));
  assert.ok(opened());
  box.dispatchEvent(new Event('pointerleave',{pointerType:'mouse'}));
  assert.ok(!opened());
  grips[0].focus();
  assert.ok(opened());
  bars[1].focus();
  assert.ok(!opened());
  assert.equal(box.querySelectorAll('.ml-grip.mp-lit').length,1);
  assert.ok(grips[1].classList.contains('mp-lit'));
  assert.equal(box.querySelectorAll('line.mp-lit').length,1);
  assert.equal(box.querySelectorAll('.mp-point.mp-lit').length,1);
  bars[1].blur();
  assert.equal(box.querySelector('.mp-lit'),null);
  assert.equal(pin.getAttribute('aria-pressed'),'false');
  assert.ok(pin.getAttribute('aria-label') && pin.getAttribute('aria-description') && pin.getAttribute('title'));
  assert.match(sheet,/button\.mp-pin \{[^}]*width: 44px; height: 44px/);
  pin.click();
  box.dispatchEvent(new Event('pointerleave',{pointerType:'mouse'}));
  assert.ok(opened());
  redraw();
  const again=root.querySelector('.mp-pin');
  assert.equal(again.getAttribute('aria-pressed'),'true');
  assert.ok(root.querySelector('.mp-open'));
  again.click();
  assert.equal(root.querySelector('.mp-open'),null);
});

test('touch preview expires three seconds after the last finger lifts',()=>{
  const {root,hand,wait,redraw}=open(390,844,'trumpet');
  const box=root.querySelector('.mp-portrait');
  const finger=hand('touch');
  finger.down(box,5,5).up();
  wait(2800);
  finger.down(box,6,6);
  wait(3100);
  assert.ok(box.classList.contains('mp-open'));
  finger.up();
  wait(1000);
  redraw();
  wait(1999);
  assert.ok(root.querySelector('.mp-open'));
  wait(1);
  assert.equal(root.querySelector('.mp-open'),null);
});

test('a first touch at a shared body point takes either axis immediately with one undo',()=>{
  for(const vertical of [false,true]) {
    const {root,bars,hand,wait}=open(390,844,'concert-grand');
    const box=root.querySelector('.mp-portrait'), stem=box.querySelector('line');
    const x=Number(stem.getAttribute('x1')), y=Number(stem.getAttribute('y1'));
    const index=vertical?4:0, bar=bars[index], start=bar.stands(), depth=Doc.history.length;
    const before=JSON.stringify(M.song);
    assert.ok(!box.classList.contains('mp-open'));
    const finger=hand('touch').down(box,x,y).move(x+(vertical?0:15),y-(vertical?15:0));
    assert.ok(bar.stands()>start);
    assert.equal(box.querySelector('.ml-grip.mp-lit').getAttribute('aria-label'),bar.getAttribute('aria-label'));
    finger.move(x+25,y-25).up();
    assert.equal(Doc.history.length,depth+1);
    wait(3000);
    assert.equal(box.querySelector('.mp-lit'),null);
    assert.ok(!box.classList.contains('mp-open'));
    Doc.undo();
    assert.equal(JSON.stringify(M.song),before);
  }
});

test('a slider in motion lights just its own endpoint, an LFO moves just a mark',()=>{
  const {bars,grips,root,hand}=open(1440,900,'concert-grand');
  const box=root.querySelector('.mp-portrait'), point=box.querySelector('.mp-point');
  const drag=hand().down(bars[0],0,0).move(12,0);
  assert.equal(box.querySelector('.ml-grip.mp-lit'),grips[0]);
  assert.equal(box.querySelectorAll('line.mp-lit').length,1);
  assert.equal(box.querySelector('.mp-point.mp-lit'),point);
  assert.equal(point.style.left,box.querySelector('line.mp-lit').getAttribute('x1')+'px');
  drag.up();
  bars[0].blur();
  bars[0].modulated(.1,[0,1]);
  assert.equal(box.querySelector('.mp-point.mp-moving'),point);
  const travel=point.style.getPropertyValue('--travel');
  bars[0].modulated(.9,[0,1]);
  assert.notEqual(point.style.getPropertyValue('--travel'),travel);
  assert.equal(box.querySelector('.mp-lit'),null);
  assert.ok(!box.classList.contains('mp-open'));
  bars[0].modulated(null,[0,1]);
  assert.equal(box.querySelector('.mp-moving'),null);
});

test('every main slider renders its declared shared icon for all instruments',()=>{
  const {redraw,win}=open(1440,900,'concert-grand');
  const icons=Reflect.get(win,'S88Controls').ICONS;
  let total=0;
  for(const {id,panel,bindings} of Object.values(kit.instrumentRegistry)) {
    const song=M.initSong(1);
    song.tracks[0].patch=M.patch(kit.projectFamilyControls(kit.createInstrument(panel),bindings));
    assert.ok(Doc.load(song),id);
    const rows=redraw();
    assert.equal(rows.length,8,id);
    for(const [i,c] of panel.controls.entries()) {
      const name=id+'.'+c.key;
      assert.ok(c.icon && c.icon!=='dial' && Object.hasOwn(icons,c.icon),name);
      const svg=rows[i]?.querySelector('.rg-pic span')?.innerHTML;
      assert.ok(svg?.includes('d="'+icons[c.icon]+'"'),name);
      total++;
    }
  }
  assert.equal(total,177*8);
});

test('phone headers stay on one line and both kinds of slider have the same inset',()=>{
  const {root,redraw}=open(390,844,'concert-grand');
  for(const name of ['Grand piano','Trumpet','Harpsichord']) {
    const song=structuredClone(M.song);
    song.tracks[0].patch.name=name+', model';
    assert.ok(Doc.load(song));
    redraw();
    const head=root.querySelector('.mp-card header');
    assert.equal(head.querySelector('.instrument-label').textContent,name);
    assert.ok(head.querySelector('[data-k="all"]'));
  }
  assert.match(sheet,/\.mp-card \.g-sec > header:has\(\.instrument-name\) \{ flex-wrap: nowrap/);
  assert.match(sheet,/\.mp-card \.instrument-name \.instrument-label \{[^}]*white-space: nowrap; text-overflow: ellipsis/);
  assert.match(sheet,/@container portrait \(width < 960px\) \{\s*\.mp-card \.rg-pic \{ display: none \}\s*\.mp-card \.rg-pile > \.rg > b \{ padding-inline-start: 9px/);
});

test('a raw PIANO stays in the ordinary sound editor without drum bindings',()=>{
  const {root,redraw}=open(1440,900,'concert-grand');
  const song=M.initSong(1), patch=M.patch({});
  patch.ops[0].type='PIANO';
  song.tracks[0].patch=patch;
  assert.ok(Doc.load(song));
  assert.equal(kit.instrumentId(M.song.tracks[0].patch),null);
  assert.equal(redraw().length,0);
  assert.equal(root.querySelector('.mp-portrait'),null);
  assert.ok(root.querySelector('.dvface'));
});

test('redraw, resize after removal and close release observers and touch timers',()=>{
  const {win,hand,root,redraw,observers,removals,size}=open(390,844,'trumpet');
  const later=Reflect.get(win,'setTimeout'), clear=Reflect.get(win,'clearTimeout');
  const timers=new Set();
  Reflect.set(win,'setTimeout',(/** @type {()=>void} */ fn,/** @type {number} */ ms)=>{
    const id=later(fn,ms);
    if(ms===3000) timers.add(id);
    return id;
  });
  Reflect.set(win,'clearTimeout',(/** @type {number} */ id)=>{timers.delete(id);clear(id);});
  hand('touch').down(root.querySelector('.mp-portrait'),5,5).up();
  assert.equal(timers.size,1);
  for(let i=0;i<5;i++) {
    redraw();
    if(!i) size([{contentRect:{width:10,height:10}}]);
    for(const check of removals) check();
    assert.equal(observers.size,1);
    assert.equal(removals.size,1);
    assert.equal(timers.size,1);
  }
  root.replaceChildren();
  for(const check of removals) check();
  assert.equal(observers.size+removals.size+timers.size,0);
});

test('grips use native keyboard steps and settle, and disabled controls ignore fingers and keys',()=>{
  const {win,root,key,hand}=open(390,844,'trumpet');
  const pictures=Reflect.get(win,'S88ModelPictures'), plain=Reflect.get(win,'S88Plain');
  for(const max of [10,10000]) for(const disabled of [false,true]) {
    let done=0;
    const bar=plain.range({label:'Time',min:0,max,step:.1,value:0,disabled,
      curve:{from:(/** @type {number} */ v)=>Math.sqrt(v/max),to:(/** @type {number} */ f)=>max*f*f},
      set(){},done(){done++;}});
    const box=pictures.portrait({src:'test',points:[[320,200]]},'Test',[bar]);
    root.replaceChildren(bar,box);
    const grip=box.querySelector('.ml-grip');
    assert.equal(grip.getAttribute('tabindex'),String(bar.tabIndex));
    assert.equal(grip.getAttribute('aria-disabled'),bar.getAttribute('aria-disabled'));
    grip.focus(); key('ArrowRight');
    assert.equal(bar.stands(),disabled?0:max/100);
    assert.equal(done,disabled?0:1);
    if(disabled) {
      key('End');
      hand().down(grip,0,0).move(60,-60).up();
      hand().down(box,160,144).move(220,84).up();
      assert.equal(bar.stands(),0);
      assert.equal(done,0);
    }
  }
});
