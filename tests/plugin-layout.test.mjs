// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
/** @typedef {{size:number,pen?:number,track?:number,wide?:number}} Ink */
/** @typedef {{label:string,set:[number,number,number],attrs:Record<string,string>}} Dial */
/** @typedef {{S88Type:{use<T>(font:string,work:()=>T):T,draw(label:string,o:Ink):{w:number},nib(n:number):number,pen(s:string):number},S88Classics:{kit:PlugInk,defs:Record<string,PlugClassic>,html(spec:object,host:object):string},S88Parts:{knob(o:Dial,pos:object,f:()=>string):string},S88HwControls:{renderKnobHtml(o:Dial):string}}} ClassicPage */
/** @param {unknown} page @returns {asserts page is ClassicPage} */
function mounted(page) { assert(page && typeof page==='object' && 'S88Type' in page && 'S88Classics' in page); }
const read=(/** @type {string} */ name)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

for (const [unit,width,left] of /** @type {const} */ ([['boom',60,30],['club',80,40]])) test(unit+' printed strokes stay inside the columns',()=>{
  const window={S88L10n:{t:()=>''}, S88ClassicDrums:{lane:()=>''}};
  for(const name of ['os/core/drum-machines','kit/lettering','kit/classic-panel','kit/classics/'+unit])
    vm.runInNewContext(read('ui/'+name+'.js'),{window});
  mounted(window);
  const {S88Type:T,S88Classics:C}=window, spec=C.defs[unit];
  let count=0;
  /** @param {string} label @param {Ink} o @param {number} room */
  function check(label,o,room) {
    const size=T.draw(label,o).w+Number(o.pen||T.nib(o.size));
    // The panel scales as a unit. Include pen width in the bounds.
    assert(size<=room-8,label+' needs '+size+' in '+room);
    count++;
  }
  assert(spec);
  Object.assign(window,{S88Parts:{metal:()=>'',plate:()=>'',middle:()=>0,print(/** @type {string} */ label,/** @type {Ink & {x:number,y:number}} */ o) {
    if(o.y>50) {
      const double=Number.isInteger((o.x-left)/width);
      check(label,o,double?2*width:width);
    }
    return '';
  }}});
  window.S88HwControls={renderKnobHtml(/** @type {Dial} */ o) {
    const [size,track,wide]=o.set;
    check(o.label,{size,track,wide},width);
    return '';
  }};
  const knobs=spec.controls.map(c=>({node:c.voice,param:c.k,name:c.k,value:0}));
  C.html({spec,unit,name:unit,module:{knobs}},{dial:()=>({scale:1}),reading:()=>''});
  assert(count>spec.controls.length);
});

test('the suite makes narrow slider names visible and splits step rows evenly',()=>{
  const css=read('plugins/ui/shell.css');
  assert.match(css,/@container lab-slider [^{]+\{[^}]*\.rg b\s*\{[^}]*display:block/);
  assert.match(css,/\.lab-path-beat .*data-n="16".*repeat\(8,/);
  assert.match(css,/\.loop-steps .*repeat\(8,/);
  assert.match(css,/\.lab-path-delay .*data-n="5".*repeat\(5,/);
});
test('Orrery labels and caption cover the rays inside the rim',()=>{
  const s=read('ui/kit/classics/orrery.js');
  assert(s.indexOf('data-or="caption"')>s.indexOf('data-or="rays"'));
  assert.match(s,/class="or-label"/);
  assert.match(s,/RIM = 14\d/);
});

/** @param {string} unit */
function classic(unit) {
  const window={S88L10n:{t:()=>''}, S88ClassicDrums:{lane:()=>''}};
  for(const name of ['os/core/drum-machines','kit/lettering','kit/parts','kit/classic-panel','kit/classics/'+unit])
    vm.runInNewContext(read('ui/'+name+'.js'),{window});
  mounted(window);
  return window;
}
// All coordinates in these lettering paths, including Bezier control points.
/** @param {string|undefined} d @returns {[number,number][]} */
const points=d=>[...String(d).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([,x,y])=>[Number(x),Number(y)]);
test('Field Case keeps all subtitle ink between grille and bezel',()=>{
  const {S88Classics:C,S88Type:T}=classic('fieldcase');
  const spec=C.defs.fieldcase; assert(spec);
  const svg=T.use('din',()=>spec.print(C.kit));
  const words=[...svg.matchAll(/data-t="([^"]+)"[^>]*--w:([\d.]+)px" d="([^"]+)"/g)]
    .filter(([,,,d])=>points(d).some(([x,y])=>x>1100 && y>400 && y<480));
  assert.equal(words.map(m=>m[1]).join(' '),'FIELD CASE A CORD TAKES THE PLACE OF WHAT IS IN THE BOX');
  for (const [,name,pen,d] of words)
    for (const [x] of points(d)) assert(x-Number(pen)/2>=1116 && x+Number(pen)/2<=1246,name+' at '+x);
});
test('Club Machine leaves air between bottom ticks and knob lettering',()=>{
  const window=classic('club'), {S88Classics:C,S88Parts:P,S88Type:T}=window, spec=C.defs.club; assert(spec);
  const knobs=spec.controls.map(c=>({node:c.voice,param:c.k,name:c.k,value:0}));
  const seen=new Set();
  window.S88HwControls={renderKnobHtml(/** @type {Dial} */ o) {
    if (o.attrs['data-rk-node']==='TIME') return '';
    const svg=P.knob(o,{origin:0,u:0},()=>'');
    const tickMatch=svg.match(/translate\(\S+ ([\d.]+)\)" d="([^"]+)"/);
    const labelMatch=svg.match(/class="pt-name"><path style="--w:([\d.]+)px" d="([^"]+)"/);
    assert(tickMatch && labelMatch);
    const [,cy,ticks]=tickMatch, [,pen,d]=labelMatch;
    const bottom=Number(cy)+Math.max(...points(ticks).map(p=>p[1]))+T.pen('din')/2;
    const top=Math.min(...points(d).map(p=>p[1]))-Number(pen)/2;
    assert(top-bottom>=1,o.label+' clearance '+(top-bottom));
    seen.add(o.label);
    return '';
  }};
  C.html({spec,unit:'club',name:'club',module:{knobs}},{dial:()=>({scale:1}),reading:()=>''});
  assert(seen.has('LEVEL') && seen.has('RIDE'));
});
test('Orrery shields each destination from stars and rays at sparse and full routing',()=>{
  const root=classic('orrery');
  const code=read('ui/kit/classics/orrery.js').split("words.innerHTML = ")[1]?.split(".join('');")[0];
  assert(code);
  const render=Function('root','ends','spot','TO','return '+code);
  for (const n of [2,10,21]) {
    const ends=Array.from({length:n},(_,i)=>({x:0,y:0,a:i*2*Math.PI/n,d:i%3}));
    /** @type {string[]} */
    const labels=root.S88Type.use('low',()=>render(root,ends,()=>({x:0,y:0}),['CUTOFF','WIDTH 1','LFO 5 DEPTH']));
    assert.equal(labels.length,n);
    for (const svg of labels) {
      const rect=svg.match(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"[^>]*fill="#[\da-f]{6}"[^>]*\/>/);
      assert(rect && rect.index!=null && rect.index<svg.indexOf('<path'), 'label needs opaque backing');
      const [,x,y,w,h]=rect.map(Number);
      assert(x!=null && y!=null && w!=null && h!=null);
      const path=svg.match(/<path\b[^>]* d="([^"]+)"/);
      assert(path?.[1]);
      const strokes=points(path[1]);
      assert(strokes.length>0);
      for (const [a,b] of strokes)
        assert(a>=x+1 && a<=x+w-1 && b>=y+1 && b<=y+h-1);
      assert(w<2*147*Math.tan(Math.PI/n));
    }
  }
});
test('Mod Lab splits the nine divisions into complete rows',()=>{
  assert(read('plugins/ui/shell.css').match(/\.lab-path-modulation .*\.lab-divisions[^{}]*\{[^}]*repeat\(3,/));
});
test('the Window menu can reopen the chooser directly',()=>{
  const menu=read('third_party/clap-wrapper/src/detail/standalone/macos/MainMenu.xib');
  const id=menu.match(/<window title="\$\{SA_OUTPUT_NAME\}"[^>]* id="([^"]+)"/)?.[1];
  assert(id);
  assert(menu.split('systemMenu="window"')[1]?.includes('selector="makeKeyAndOrderFront:" target="'+id+'"'));
});
test('rack mount waits for its first drawing and the pictures that drawing requested',async()=>{
  /** @type {string[]} */
  const order=[];
  const window={S88L10n:{},S88Page:{about:{kind:'rack'}},S88Plain:{h:()=>({})},
    S88ClassicLine:{},S88Classics:{defs:{}},S88PluginSong:{open(){}},S88Face:{},
    S88RackStudio:{state:{},async mountTrack(){await Promise.resolve();order.push('draw');}},
    S88Parts:{async ready(){order.push('requested');await Promise.resolve();order.push('loaded');}}};
  vm.runInNewContext(read('plugins/ui/rack.js'),{window});
  const mount=Reflect.get(window.S88Face,'mount'); assert(typeof mount==='function');
  await mount({append(){}});
  assert.deepEqual(order,['draw','requested','loaded']);
});
