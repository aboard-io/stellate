import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../ui/'+f,import.meta.url),'utf8');
const room = read('tape-room.js');
const block = (text,a,b) => text.slice(text.indexOf(a),text.indexOf(b,text.indexOf(a)));
function stage() {
  const freed = [], S = {studio:{},table:{style:'PRINT'}};
  const gl = {createFramebuffer:()=>({}),bindFramebuffer(){},framebufferTexture2D(){},
    deleteTexture:t=>freed.push(t),deleteFramebuffer:t=>freed.push(t)};
  const root = {S88Tabletop:{STYLES:['PHOTO','PRINT']},
    S88RoomOptics:{depthOf:()=>['packed','depth-stencil','24_8','both']}};
  const code = block(room,'let easel = null','function ink(') +
    block(room,'const back = () =>','canvas.addEventListener') +
    block(room,'function paint(dt','gather();')+'return easelOf; } return {paint,back}';
  const api = Function('S','gl','root','texture','build',code)(S,gl,root,(...a)=>a,()=>{});
  return {S,freed,...api};
}
test('Room and optics use the same depth format',()=>{
  assert.equal(stage().paint(0,null,80,60).deep[4],'packed');
});
test('restore replaces even a same-size easel',()=>{
  const {paint,back}=stage(), before=paint(0,null,80,60);
  back();
  assert.notEqual(paint(0,null,80,60).fb,before.fb);
});
test('Photo releases both textures and the framebuffer',()=>{
  const {paint,S,freed}=stage();
  paint(0,null,80,60); S.table.style='PHOTO';paint(0,null,80,60);
  assert.equal(freed.length,3);
});
test('camera and inset go through the same ink pass',()=>{
  const {paint,S}=stage(); S.shot={};
  assert.ok(paint(0,{},80,60));
  const body=block(room,'function paint(dt','S.studio.style = 0');
  assert.ok(body.includes('second()') && body.indexOf('second()')<body.indexOf('ink(easelOf'));
  assert.match(body,/blitFramebuffer/);
});
const ink=block(room,'const INK_F','const DIM_V');
test('one depth stencil per pixel, no opaque floor reflection',()=>{
  assert.doesNotMatch(ink,/for \(int i/);
  assert.match(block(room,'// ---- under the table','drawFeet();'),/style [<]=? [12]/);
});
test('ink leaves printed surfaces, wires and ring strokes legible',()=>{
  const studio=read('tape-studio.js');
  const print=studio.match(/x = (l \* [^;]+); vec3 night/)[1];
  const x=Function('l','lit','return '+print);
  assert.ok(x(.06,1)<.24,'lit black must stay in the dark ink band');
  assert.match(ink,/\.a < /);
  assert.match(room,/mat == \$\{Made.NUMBER.rubber\}/);
  assert.match(block(room,'const RING_F','const INK_F'),/style >= 3/);
});
test('still mode suppresses screen-space hatching',()=>{
  assert.match(ink,/still/);
});
test('camera forwards look and releases a lost stage',async()=>{
  const tables=[], ended=[], state={style:'PEN',things:[]};
  let lost=false,full=false;
  const w={document:{head:{append:s=>s.onload()},createElement:()=>({getContext:()=>({drawImage(){}})})},
    S88:{song:{tracks:[{host:{id:'tabletop',state}}]}},S88Tabletop:{state:s=>s},
    S88RoomCamera:{at:()=>({state,thing:()=>({kind:'camera'}),snapshot:()=>({cameras:[]})}),
      frameAt:x=>x,gl:()=>({take(){},end(){}})},
    S88TapeRoom:{make:()=>full?null:({gl:{isContextLost:()=>lost},table:t=>tables.push(t),end:()=>ended.push(1)})},
    S88TableStand:{make:()=>({})}};
  Function('window','setTimeout','clearTimeout',read('room/camera-film.js'))(w,()=>{},()=>{});
  const f=w.S88RoomFilm.film('camera:1');await f.opened;
  assert(f.shot(0));lost=true;assert.equal(f.shot(1),null);
  lost=false;full=true;assert.equal(f.shot(1),null);
  full=false;assert(f.shot(1));
  assert.deepEqual([tables[0].style,ended.length],['PEN',1]);
});
test('style and choice names follow the current language',()=>{
  let lang='a';
  const w={S88Tabletop:{STYLES:['PHOTO','PEN']},S88L10n:{t:k=>lang+k}};
  Function('window',read('room/hud/tray.js'))(w);
  lang='b';
  const it=w.S88HudTray.roomControls({style:'PEN'}).find((/** @type {{id:string}} */ c)=>c.id==='style');
  assert.equal(it.shown,'broom-style-pen');
  assert.equal(it.name,'btabletop-style');
});
test('menu owns focus, labels radio groups and restores the opener',()=>{
  const opener={focus(){doc.activeElement=this;}};
  const doc={activeElement:opener,createElement:()=>({
    children:[],append(...a){this.children.push(...a);},
    replaceChildren(...a){this.children=a;},focus:opener.focus,
    setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},addEventListener(){}
  })};
  const r={x:0,y:0,w:44,h:44}, w={S88HudChoice:{keyRects:()=>[{...r,index:0,label:'Pen'}],activeIndex:()=>0}};
  Function('window',read('room/hud/focus.js'))(w);
  const container=Object.assign(doc.createElement(),{ownerDocument:doc});
  const f=w.S88HudFocus.mount(container,{});
  const background={set inert(v){this.disabled=v;if(v)doc.activeElement=null;}};
  container.append(background);
  f.sync({tray:{...r,closeBtn:r,controls:[{...r,id:'style',type:'choice',name:'Look'}]}});
  const [layer]=container.children;
  assert(background.disabled);
  assert.equal(layer.role,'dialog');
  assert.equal(layer.children[1].role,'radiogroup');
  assert.equal(doc.activeElement,layer.children[0]);
  f.sync({});
  assert.equal(background.disabled,false);
  assert.equal(doc.activeElement,opener);
});
test('menu can rest and responds to contrast changes',()=>{
  const hud=read('room/hud/hud.js');
  assert.doesNotMatch(block(hud,'function step(dt, ms)','function drawSolids()'),/ui\.spin \+/);
  assert.match(hud,/highC, forced, calm\].*addEventListener/);
  assert.match(read('room/hud/hud.css'),/forced-colors/);
});

test('projector solid follows pan and tilt',async()=>{
  const {T,drawn,outside}=await import('./table/drawn.mjs');
  for(const PAN of [9,31,50,75,83]) for(const TILT of [0,25,50,75,100]){
    const set={PAN,TILT},[solid]=T.solidsOf({kind:'projector',set});
    for(const q of drawn('projector',{set})) for(const p of q.points) {
      assert.ok(outside(solid,p)<.7, q.name+' at '+PAN+'/'+TILT+' outside by '+outside(solid,p));
    }
  }
});

test('frame zero includes the other camera',async()=>{
  /** @type {{opened:Promise<void>,shot(i:number,w?:number,h?:number,playing?:boolean):{w:number}|null}} */
  let other;
  let seen;
  const draws=[0,0,0];
  const state={things:[]},noop=()=>{};
  const w={document:{head:{append:s=>s.onload()},createElement:()=>({getContext:()=>({drawImage:noop})})},
    S88:{song:{tracks:[{host:{id:'tabletop',state}}]}},S88Tabletop:{state:s=>s},
    S88RoomCamera:{at:()=>({state,thing:()=>({kind:'camera'}),snapshot:()=>({cameras:[0,1,2]})}),
      frameAt:x=>x,gl:()=>({take(room,q,/** @type {number} */ eye){
        draws[eye]=(draws[eye]||0)+1;
        if(eye===1) seen=other.shot(0);
      },end:noop})},
    S88TapeRoom:{make:()=>({gl:{isContextLost:()=>false},table:noop,end:noop})},
    S88TableStand:{make:()=>({})}};
  Function('window','setTimeout','clearTimeout',read('room/camera-film.js'))(w,noop,noop);
  const f=w.S88RoomFilm.film('camera:1');other=w.S88RoomFilm.film('camera:2');
  await Promise.all([f.opened,other.opened]);f.shot(0);assert(seen);
  draws.fill(0);
  for(let i=1;i<=10;i++){
    f.shot(i,384,216,true);
    other.shot(i,720,1280,true);
    f.shot(i,800,800,true);
    const view=other.shot(i,384,216,true);
    if(i>1) assert.equal(view?.w,1280);
  }
  assert.deepEqual(draws,[0,10,10]);
  console.log('Two cameras over 10 fields drew 10 and 10 times.');
});
test('drawn prints encode their texture and protect lettering',()=>{
  assert.match(room,/vec4\(tone\(p.rgb \* col\), 0\.\)/);
  assert.doesNotMatch(read('room/synth-look.js'),/lettering,text,'paper'/);
  assert.doesNotMatch(read('table/things/screen/look.js'),/'labels','paper'/);
});
test('more contrast makes orange darker',()=>{
  const w={};Function('window',read('room/hud/label.js'))(w);
  const {palette}=w.S88HudLabel;
  const red=hc=>parseInt(palette(hc).plateOrange.slice(1,3),16);
  assert(red(true)<red(false));
});
test('drawn horizon follows the ground',()=>{
  assert.doesNotMatch(read('tape-studio.js'),/clear: toned\(BACK\)/);
});
test('camera AIM reads a name',()=>{
  const code=block(read('room/hud/panel.js'),'function controlOf','\n}');
  const control=Function('root',code+'\n} return controlOf')({S88L10n:{t:id=>id}});
  const q=control({id:'AIM'},3.125,()=> '2',[{slot:1,name:'Snare'}]);
  assert.equal(q.shown,'Snare');
});

test('framing a camera before the Room has both dimensions keeps the current view',()=>{
  for(const [w,h] of [[0,0],[0,720],[1280,0]]) {
    const S={w,h,view:{x:4,y:2,d:70}};
    const craneView=Function('S',block(room,'const craneView =','const opening=')+'return craneView')(S);
    assert.equal(craneView({pts:[[1,2,3],[20,40,60]],yaw:0,pitch:0,reserve:true}),S.view);
  }
});
