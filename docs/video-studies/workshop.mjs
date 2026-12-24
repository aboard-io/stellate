// Run with node docs/video-studies/workshop.mjs <empty output directory>.
// Composes in a private browser context. Requires the browser test fixture.
import {chromium,studio} from '../../tests/browser/site.mjs';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve(process.argv[2]||'workshop-prints');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch();
const errors=[];
const pieces=[
  {name:'Switchyard',bpm:120,
    cues:[
      [[0,1,4,94],[2,1,4,24,true],[7,1,4,22]],
      [[0,1,4,95],[1,1,4,70],[7,2,8,32]],
      [[2,1,4,99],[3,1,4,68],[1,2,7,37,true,.375]],
      [[0,1,4,98],[3,1,4,83],[5,2,7,30,false,.25]],
      [[4,1,4,72],[1,.5,2,45,true],[6,.5,1,32,true,4]]
    ]},
  {name:'Lunar Relay',bpm:96,
    cues:[
      [[0,.5,2,82,true],[6,.25,1,24],[1,1,2,32,false,5]],
      [[0,.5,2,85],[1,1,4,55,true],[5,.5,2,29,false,2]],
      [[2,.5,2,91],[3,1,4,58],[1,2,7,26,true,.625]],
      [[2,.5,2,86,true],[3,.5,2,64,true],[6,.25,1,32,true,2]],
      [[4,.5,2,81],[1,1,2,38,true],[5,.25,1,23,false,2]]
    ]}
];
async function compose(piece,index){
  const {bpm,name,cues}=piece,slug=name.toLowerCase().replace(' ','-');
  const p=await browser.newPage({viewport:{width:1280,height:940}});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  const open=async id=>{
    await p.evaluate(id=>location.hash='#/open/lab/'+id,id);
    await p.locator('.ws-'+id).waitFor();
  };
  const press=label=>p.locator('.ws').getByText(label,{exact:true}).click();
  async function get(label,file){
    const [d]=await Promise.all([p.waitForEvent('download'),press(label)]);
    await d.saveAs(join(out,file));
  }
  const loops=['points','signal','siding','crossing','last-car','uplink','beacon','orbit','eclipse','return'];
  await p.goto(studio('#/open/lab/buchla-100'));
  await p.locator('.hp-plate').first().waitFor();
  for(let j=0;j<5;j++){
    await p.evaluate(async id=>{await S88RackStudio.mountRack(id);S88RackStudio.refresh();},'hundred-'+loops[index*5+j]);
    const kept=await p.evaluate(()=>window.S88Workshop.takes.length);
    await p.locator('.b1').getByText('Keep loop',{exact:true}).click();
    await p.waitForFunction(n=>window.S88Workshop.takes.length>n,kept);
  }
  await p.locator('.b1').getByText('Open Workshop',{exact:true}).click();
  await p.locator('.ws-radiophonic').waitFor();
  for(const [j,cue] of cues.entries()){
    await p.evaluate(cue=>{
      const change=(el,v)=>{el.value=v;el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input'));};
      document.querySelectorAll('.ws-panel').forEach((deck,k)=>{
        const [id,speed,count,level,reverse=false,at=0]=cue[k];
        const select=deck.querySelector('select');
        change(select,id>=5?'':select.options[id+1].value);
        const rev=deck.querySelector('button');
        if((rev.getAttribute('aria-pressed')==='true')!==reverse)rev.click();
        const slider=(key,value)=>change(deck.querySelector('[aria-label="'+key+'"]'),value);
        slider('Speed',speed);slider('Copies',count);slider('Level',level);slider('Start · s',at);
      });
    },cue);
    await press('Keep mix');
    await get('Print WAV',slug+j+'.wav');
    const bytes=readFileSync(join(out,slug+j+'.wav'));
    assert.equal(bytes.length-44,48000*4*960/bpm);
    console.log(name,'cue',j+1);
  }
  await pictures(p,index,open,press,get,slug);
  await p.close();
}
try{for(const [i,piece] of pieces.entries())await compose(piece,i);assert.deepEqual(errors,[]);}
finally{await browser.close();}

async function pictures(p,index,open,press,get,slug){
  await p.evaluate(index=>{
    const V=window.S88VideoEngine;
    const film=V.createDefaultProject();
    const palette=index?['#82dbff','#ffc37d','#658bff','#e4b1fc']:['#ff541b','#ffc149','#81eec4','#f8dfab'];
    const bg=index?'#060b22':'#170e13';
    const kinds=index?['TORUS3D','SPHERE3D','TORUS3D','PYRAMID3D']:['CUBE3D','TORUS3D','CUBE3D','PYRAMID3D'];
    film.scenes=palette.map((color,i)=>{
      const objs=[],num=index?[1,1,3,1][i]:[3,1,5,2][i];
      for(let k=0;k<num;k++){
        const x=50+(k-(num-1)/2)*(index?15:19);
        const w=(index?[54,28,30,47]:[20,55,14,32])[i];
        const start={x,y:50,w,ry:k*25,rx:25+10*k,rot:15*i};
        const end={...start,ry:start.ry+(index?180:360),rx:start.rx+180,rot:start.rot+180};
        objs.push(V.makeObject(kinds[i],2,{color,style:(index?['CHROME','HIDDEN','CHROME','POSTER']:['POSTER','CHROME','HIDDEN','POSTER'])[i],
          react:'OFF',ease:'LINEAR',start,end}));
      }
      return V.makeScene(i,{name:'Negative '+(i+1),objects:objs,bg});
    });
    film.scenes.push(V.makeScene(4,{name:'Prints',objects:[],bg}));
    window.S88Doc.dispatch([window.S88Ops.set(['film'],film)],{label:'Study negatives'});
  },index);
  const pick=async (name,value)=>p.locator('.ws select[aria-label="'+name+'"]').selectOption(String(value));
  const range=async (name,value,i=0)=>p.locator('.ws input[aria-label="'+name+'"]').nth(i).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},value);
  await open('film');
  const choices=await p.getByLabel('Soundtrack',{exact:true}).locator('option').evaluateAll(list=>list.map(o=>o.value));
  for(let j=0;j<5;j++){
    if(j)await open('film');
    await press('Pause');
    await pick('Source A',[0,1,2,3,0][j]);
    await pick('Source B',[1,2,3,1,2][j]);
    await pick('Print to',4);
    await range('Frames',index?64:[32,64,32,64,64][j]);
    await range('Frames',index?[57,48,60,32,63][j]:[31,32,24,48,31][j],1);
    await range('Exposure',[32,60,65,45,27][j],1);
    await range('Registration',(j-2)*9,1);
    await range('Gate weave',index?1:2);
    await pick('Print through',j===3?'difference':'screen');
    await p.evaluate(({j,index})=>{
      const c=document.querySelector('.ws-view'),box=c.getBoundingClientRect();
      const slider=document.querySelector('[aria-label="Print frame"]');
      const tool=document.querySelector('[aria-label="Tool"]');
      const width=document.querySelector('[aria-label="Width"]');
      function event(type,x,y){
        const e=new PointerEvent(type,{clientX:box.left+box.width*x/384,clientY:box.top+box.height*y/216});
        // Synthetic strokes have no hardware pointer to capture.
        Object.defineProperty(e,'pointerId',{value:1});
        c.dispatchEvent(e);
      }
      c.setPointerCapture=()=>{};
      const set=(el,x)=>{el.value=x;el.dispatchEvent(new Event(el===tool?'change':'input'));};
      for(let f=0;f<64;f+=index?2:1){
        set(slider,f);set(tool,'Punch');set(width,index?1:f%8===0?3:1);
        const t=f*Math.PI/32;
        const x=index?192+141*Math.sin(t*2+j):28+21*(f%16);
        const y=index?108+80*Math.cos(t*3):f%4===0?27:189;
        event('pointerdown',x,y);event('lostpointercapture',x,y);
        if(f%8!==0)continue;
        set(tool,index?'Scratch':'Carmine');set(width,index?1:2);
        const pos=18+((f*17+j*33)%345);
        event('pointerdown',pos,0);
        for(let k=1;k<=18;k++)event('pointermove',pos+2*Math.sin(k*12.1+f)+k*.16,k*12);
        event('lostpointercapture',pos,216);
      }
    },{j,index});
    await pick('Soundtrack',choices[6+j]);
    await press('Pause');
    await get('Print PNG sheet',slug+j+'.png');
    await press('Keep clip');
    await p.getByText(/^Kept in/).waitFor();
    await open('glitch');
    const id=await p.evaluate(()=>window.S88Video.project().scenes[4].objects.at(-1).id);
    await pick('Source A',id);
    await pick('Mode','insert');
    await pick('Processor',['ROW TEAR','SIGNAL SMEAR','BLOCK HOLD','ROW TEAR','SIGNAL SMEAR'][j]);
    await range('Damage',index?39:68);
    await get('Print PNG sheet',slug+j+'-fault.png');
    console.log(slug,'print',j);
  }
}
