import { material as stock } from './instruments/core.mjs';
// The same unmounted Room subjects, including the picker's trim lists.
// Each arrangement specifies projected boxes in a common picture plane.
import { Stand, T } from '../tests/table/drawn.mjs';
import { subject } from './shelf_subject.mjs';
import { fit, move, webp } from './shelf_raster.mjs';
import { study } from './shelf_parts.mjs';
const {K,MATERIAL}=Stand;
const {at,mul,turn,roll,tip,size}=K;
const stand=Stand.make({state:{unit:900,view:{d:200}},mesh:(/** @type {unknown} */ m)=>m,guests(){},eye:()=>[0,40,300]},T);

/** @typedef {import('./shelf_raster.mjs').Row} Row
 * @typedef {[number,number,number,number,number?,number?,number?]} Pose */
/** @type {Record<string,Pose[]>} */
const groups={
  'string-ensemble':[[-126,0,88,238,.14],[-44,-11,75,218,.07],[28,-26,65,181,-1.62],[89,-35,58,156,-1.67],[149,-40,59,148,-1.77]],
  'chamber-strings':[[-121,-26,80,154,-1.18],[-54,-12,74,164,-1.38],[26,-3,80,180,-1.65],[121,0,98,232,-.32]],
  'pizzicato-strings':[[0,-44,325,125,-.1],[-25,51,235,90,.12]],
  'vocal-ensembles':[[-48,0,100,186,0,1.18],[48,0,100,186,0,1.92]],
  'gregorian-chant':[[0,12,101,204,0,1.6],[-81,-8,92,184,0,1.2],[81,-8,92,184,0,1.94]],
  'organum-and-drone-chant':[[-54,-16,96,170,0,1.08],[42,0,113,225,0,-.38]],
  'room-drum-kit':[[0,-32,156,150,0,1.86,.21],[-106,-8,99,72],[8,60,93,80],[112,-38,97,108],[104,98,125,43,.15],[-107,66,100,43,-.08],[-80,-5,96,78,-1.06,0,0]],
  'electronic-kit':[[-56,17,232,165,.08],[97,-42,162,130,-.12]],
  'lofi-drum-kit':[[43,13,227,161,-.12],[-103,-45,142,128,.18]],
  'chip-drum-kit':[[0,0,270,189],[126,-29,134,120,-.85,0,0]],
  'jazz-drum-kit':[[-63,-29,154,150,0,1.24,.27],[71,-39,122,95],[42,67,196,82,-.2],[-109,70,98,55,.16]],
  'percussion-kits':[[0,20,127,236],[-90,-32,136,109,.05],[86,-35,134,112,-.05]],
  'sample-orchestra-hits':[[-44,40,205,95,.23],[100,0,98,222,-.26],[-49,-61,158,71,-.14]],
  'sample-bowed-strings':[[-50,33,239,120,.34],[37,-48,222,108,.34]],
  'sample-hats-cymbals':[[-63,-43,173,110,.13],[43,51,224,125,-.19]],
  'sample-toms':[[-68,-18,165,187],[81,35,144,138]],
  'rack-acid-pair':[[-85,20,170,176,.08],[81,-16,170,176,-.08]],
};
/** @type {Record<string,number>} */
const cast={soprano:0,tenor:3,baritone:4,bass:5};
/** @type {Record<string,number[]>} */
const views={
  // roll in the frame, yaw, elevation
  violin:[-1.57,-.1,1.32],viola:[-1.57,.13,1.4],
  'bowed-cello':[0,.27,.25],'double-bass':[0,-.22,.2],
  'upright-bass':[1.06,.31,.28],'alto-sax':[.87,-.29,.18],
  'tine-piano':[0,-.59,.59],piano:[0,-.84,.52],dulcimer:[-.15,.3,1.18],
  'tonewheel-organ':[0,.38,.54],celesta:[0,-.55,.34],
  'nylon-guitar':[-.1,-.22,.14],'electric-guitar':[.55,.39,.17],
  'fret-hand':[.26,.32,.96],trumpet:[-.24,-.24,.21],
  'applause-hands':[0,-.35,.64],choristers:[0,1.22,.25],soprano:[0,1.03,.22],
  kick:[0,2.55,.31],'floor-tom':[0,-.43,.48],'room-snare':[0,.24,.68],
  cowbell:[-.26,.98,.41],conga:[-.31,-.3,.47],
};
/** @param {string} name @returns {Row[]} */
function body(name) {
  const singer=cast[name],kind=singer===undefined?name:singer<3?'singer':'baritone';
  const crop=subject('room/room-model/'+kind);
  /** @type {Row[]} */
  const rows=[];
  stand.miniature(kind,at(),1,rows,{instrument:true,crop,singer});
  if (!rows.length) throw Error(name);
  return rows;
}

/** @typedef {{x?:number,y?:number,z?:number,turn?:number,roll?:number,size?:number|number[],glow?:number}} Placement */
/** @param {string} id @returns {Promise<Row[]>} */
async function rack(id) {
  const {patches}=await import('../tests/synth-look-data.mjs');
  const wholes=Reflect.get(globalThis,'S88Wholes');
  const machine=wholes.ALL.find((/** @type {{id:string,machine:boolean}} */ w)=>w.machine && w.id===id);
  const graph={nodes:[],wires:[]};
  if (machine) wholes.put(graph,machine);
  const patch=machine?graph:(await patches(id))[0];
  const panel=Reflect.get(globalThis,'S88SynthPanel').panel(id,patch);
  const look=Reflect.get(globalThis,'S88SynthLook').make(id,panel);
  /** @type {Row[]} */
  const rows=[];
  let frame=at();
  /** @param {Placement} o */
  const pose=o=>mul(at(o.x,o.y,o.z),mul(turn(o.turn||0),mul(roll(o.roll||0),Array.isArray(o.size)?size(...o.size):size(o.size))));
  // Feed the rack's own XY display the projected edges of its wave cube.
  const lamps=new Map();
  if (id==='wave-cube') {
    const corners=Array.from({length:8},(_,n)=>{
      const x=n&1,y=(n>>1)&1,z=(n>>2)&1;
      return [.5+.34*(x-z),.5+.55*(y-.5)-.2*(x+z-1)];
    });
    lamps.set('screen.0',[0,1,3,2,0,4,5,1,5,7,3,7,6,2,6,4].map(i=>corners[i]));
  }
  look.draw({
    light(){},
    /** @param {Placement} o @param {()=>void} draw */
    in(o,draw) { const prev=frame; frame=mul(frame,pose(o)); draw(); frame=prev; },
    /** @param {string} name @param {string} material @param {number[]} colour @param {Placement} o */
    part(name,material,colour,o) {
      if (/type|shelf/.test(name)) return; // omit silk-screen legends
      rows.push([look.parts[name],mul(frame,pose(o)),MATERIAL[material],colour??stock(material).colour,o.glow||0]);
    }
  },{px:10,lamps});
  return rows;
}

/** @param {string} id @param {string} method @param {string} source */
export async function solid(id,method,source) {
  const recording=method==='recording';
  /** @type {Row[]} */
  const rows=[];
  const group=groups[id];
  const names=source==='acid-pair'?['acid-pair','acid-pair']:source.split('+');
  for (const [j,name] of names.entries()) {
    if (name==='damper') continue;
    let [angle=0,yaw=-.3,pitch=.44]=views[name]||[];
    /** @type {Row[]} */
    let part;
    if (name==='sticks') {
      const stick=Stand.LOOKS.sticks.shapes(K).stick;
      part=[-.15,.15].map(a=>[stick,mul(at(a*12,0,0),tip(a)),MATERIAL.beech,stock('beech').colour,0]);
    } else if (method==='scope'||name==='scope') {
      part=body('scope');
      part.push(await (await import('./shelf_scope.mjs')).display(id,recording?'envelope':name));
      const index=['trace','vector','orbit','waterfall','envelope','led'].indexOf(name);
      yaw=[-.11,.35,-.38,.21,-.24,.04][index]??.25;
      pitch=[.08,.17,.09,-.09,.25,.28][index]??.15;
      angle=[0,-.1,.12,.06,-.09,0][index]??0;
    } else if (method==='rack-body'||name==='sb-chorus6') {
      part=await rack(name);
      yaw=(id==='lab-fm'||id==='lab-sampler') ? .45 : -.29;
      pitch=id==='lab-fm' ? .38 : id==='lofi-drum-kit' ? 1.15 : .78;
      if (id==='synth-keys') { yaw=.49; pitch=.56; }
      if (id==='fm-electric-piano') { yaw=.04; pitch=.92; angle=.12; }
      if (id==='string-machine') { yaw=-.55; pitch=.42; }
      if (id==='lab-rack') { yaw=.27; pitch=.55; }
    } else if (method==='parts'||name==='didgeridoo'||name==='timpani') {
      part=study(name);
      yaw=0; pitch=0;
    } else {
      part=body(name);
      if (source.endsWith('+damper')) {
        const strings=Stand.LOOKS[name].play.strings,low=strings[0],high=strings.at(-1);
        const centre=at((low[4]+high[4])/2-2,(low[5]+high[5])/2+.4,low[6]+.6);
        part.push([K.box(3,8,1.4,.28),mul(centre,tip(-.22)),MATERIAL.redFelt,[.46,.025,.01],0]);
      }
      if (id==='piano-resonances') { yaw=.28; pitch=1.24; }
      if (id==='sample-claps-aux') { yaw=.74; pitch=.31; }
    }
    const [x,y,w,h,a=angle,s=yaw,p=pitch]=group?.[j]??[0,0,400,250];
    move(part,mul(tip(a),mul(roll(p),turn(s))));
    rows.push(...fit(part,w,h,x,y,j*130));
  }
  if (recording) {
    fit(rows,390,250);
    rows.push(...fit(study('tape'),74,50,171,-105,400));
  }
  return webp(rows);
}
