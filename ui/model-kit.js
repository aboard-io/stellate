// Instrument definitions compile to ordinary Neural9 patches. A graph owns
// its control bindings so a song remains editable without the factory catalog.
(() => {
'use strict';
const part=(id,kind,set={},fit=[])=>({id,kind,set,fit});
const move=(part,param,lo,hi,curve='linear')=>({part,param,lo,hi,curve});
const control=(name,tip,...moves)=>({name,tip,value:.5,moves});
function instrument(name,parts,joins,controls,gain,soft,loud,radiate=[]){
  const exciters=joins.map(j=>j.excite);
  return {instrument:name,parts,joins,controls,gain,play:{exciters,dampers:[],soft,loud,release:0},radiate,lanes:[]};
}

// One air jet per flue, with its own feedback, cutoff and travel time.
// The organ spreads the same building block over ranks in separate slots.
function flue(name,radius,cutoff,pressure,tilt,rollOff=1){
  return instrument(name,[
    part('jet','jet.flute',{tilt,'roll-off':rollOff,pressure},['gain','offset','travel']),
    part('pipe','tube',{radius,'end cutoff':cutoff},['loss'])
  ],[{excite:'jet',on:'pipe'}],[
    control('Air','Travel time to the edge',move('jet','travel',.45,.55)),
    control('Edge','Jet offset at the lip',move('jet','offset',0,.2)),
    control('Color','High frequency reflection',move('pipe','end cutoff',cutoff*.6,cutoff*1.4)),
    control('Damping','Pipe wall loss',move('pipe','loss',.999,.94))
  ],1,.6,.7);
}
function membrane(name,pitched){
  const result=instrument(name,[
    part('mallet','mallet',{},['mass','K']),
    part('head','drum',{strike:pitched?.6:.25,principal:+pitched,harmonic:+pitched},['density','kettle','radiation'])
  ],[{excite:'mallet',on:'head'}],[
    control('Mallet','Contact stiffness',move('mallet','K',1e7,3e9,'exp')),
    control('Strike','Distance from center',move('head','strike',pitched?.2:.05,.85)),
    control('Cavity','Enclosed air volume',move('head','kettle',.05,.4,'exp')),
    control('Decay','Energy radiated by the head',move('head','radiation',20,2,'exp'))
  ],1,.3,1);
  if(pitched)[.4,.85,.3,.5].forEach((v,i)=>{result.controls[i].value=v;});
  return result;
}
const graphs={
  timpani:membrane('Timpani',true),
  bassDrum:membrane('Concert bass drum',false),
  bourdon:flue("Subbass 16′",.01,2800,400,.15,1.3),
  principal:flue("Principal 8′",.009,3800,400,.15),
  octave:flue("Octave 4′",.008,5100,400,.14),
  mixture:flue("Fifteenth 2′",.0065,6300,410,.13)
};

// A family describes the gesture, vibrating structure and output separately.
// The same recipe is available as a standalone sound and as a Neural9 slot.
const families={
  classic:['Classic oscillator','Phase','Wave shape','Width'],
  PIANO:['Keys','Hammer','Strings','Soundboard'],
  GUITAR:['Plucked strings','Pluck','Strings','Body or pickup'],
  doubleReed:['Double reeds','Breath','Paired blades','Conical bore'],
  freeReed:['Free reeds','Air pressure','Reed banks','Air chamber'],
  loose:['Shakers','Motion','Collisions','Shell and air'],
  WIND:['Reeds','Breath','Reed','Bore and bell'],
  BRASS:['Brass','Breath','Lips','Bore and bell'],
  VOICE:['Voice','Breath','Vocal folds','Vocal tract'],
  flue:['Flutes and pipes','Air jet','Air column','Pipe mouth'],
  head:['Drums','Strike','Membrane','Shell and air'],
  plate:['Cymbals','Strike','Plate','Air'],
  bell:['Bells','Strike','Bell','Air'],
  bar:['Mallets','Strike','Bar','Resonator'],
  bowed:['Bowed strings','Bow','Strings','Body'],
  electric:['Electric keys','Strike','Tine or string','Pickup'],
  organ:['Organs','Key','Ranks','Registration']
};
// Ordered by specificity so each suggestion appears only once.
const links=[
  ['Membrane','head'],['Strings','PIANO','GUITAR','bowed'],
  ['Air column','doubleReed','WIND','BRASS','flue','organ'],
  ['Breath','doubleReed','freeReed','VOICE','WIND','BRASS','flue'],
  ['Pickup','GUITAR','electric'],['Metal vibration','bell','bar','plate','electric'],
  ['Impact','loose','bell','head','plate','bar','electric','PIANO']
];
function related(family,models){
  const rows=[];
  for(const model of models){
    const match=links.find(([, ...group])=>group.includes(family)&&group.includes(model.family));
    if(match)rows.push([model.id,model.name,match[0]+' · '+families[model.family][0]]);
  }
  return rows;
}
const fittedFamily=p=>p<=166?'head':p<=170?'plate':p<=173?'electric':p<=176?'organ':p<=179?'bowed':p===180?'flue':'bar';
const assemblies={timpani:'head',bassDrum:'head'};
const ranks=['bourdon','principal','octave','mixture'];
for(const id of ranks) graphs[id].play.soft=graphs[id].play.loud=.65;
const hand=['conga','bongo','dayan','bayan','djembe','frame','shaker','tambourine'];
const kits=[
  {name:'Acoustic · Hands',pads:hand},
  {name:'Acoustic · Jazz',pads:[159,161,167,168,164,165,169,170]},
  {name:'Acoustic · Room',pads:[160,162,167,168,164,165,166,170]},
  {name:'Acoustic · Brushes',pads:[159,163,167,168,166,165,169,170]}
];
function native(spec){
  const {kind:type,wave,pos,posY,posZ,damp,snap,cons,breath,detune,sub_p:sub,env}=spec;
  return {type,wave,pos,posY,posZ,damp,snap,cons,breath,detune,sub,env,
    ratio:3,level:100,keytrack:1,vel:type==='PIANO'||type==='GUITAR'||type==='STRUCK'?0:50};
}
// Only models with a live gesture input get player controls.
function role(op){
  if(op.type==='BUILT'){
    const driver=op.inst?.parts?.[0]?.kind;
    if(driver==='jet.flute')return op.inst.play?.soft===op.inst.play?.loud?'organ':'flue';
    return driver==='reed'?'WIND':null;
  }
  const family=describe(op);
  return ['PIANO','GUITAR','bowed','freeReed','doubleReed','WIND','BRASS','flue'].includes(family)?family:null;
}
function build(meta,makeGraph){
  const models=[];
  function register(id,name,family,create){
    models.push({id,name:name.replace(/^Model /,'').replace(' (Modeled)',''),family,create});
  }
  // Four positions on one continuous Neural9 source, available as cube corners.
  ['Sine','Triangle','Saw','Pulse'].forEach((name,i)=>
    register('classic'+i,name,'classic',()=>({type:'TABLE',table:'BASICS',pos:Math.round(i*127/3),posY:64,posZ:0,ratio:3,level:50})));
  const physical=(wave,pos,posY,posZ,damp,level,env)=>({
    type:'PHYS',wave,ratio:3,keytrack:1,pos,posY,posZ,damp,level,snap:0,vel:40,env
  });
  const sustained={a:24,d:300,s:100,r:165};
  // Pressure, contact point and signed bow speed from the sustained arco fits.
  const bows=[[48,54,88],[98,54,105],[114,18,88],[48,72,118]];
  ['Violin','Viola','Cello','Double bass'].forEach((name,i)=>
    register(['violin','viola','cello','arcoBass'][i],name+' · Arco','bowed',
      ()=>({...physical(9+i,...bows[i],18,64,sustained),vel:85,dens:50,breath:40})));
  // Breath, reed stiffness and tract. Keep the oboe's stable upper register.
  const reeds=[[105,50,36],[105,50,36],[105,75,70],[115,75,36]];
  ['Oboe','English horn','Bassoon','Contrabassoon'].forEach((name,i)=>
    register(['oboe','englishHorn','bassoon','contra'][i],name,'doubleReed',
      ()=>{
        const [pressure,stiffness,tract]=reeds[i];
        return {...physical(4+i,pressure,43,tract,stiffness,98,sustained),type:'WIND',cons:55,breath:6};
      }));
  const wind=(wave,o)=>({...physical(wave,o.pos,o.posY??50,o.posZ??0,o.damp??50,o.level??90,o.env??sustained),type:'WIND',cons:o.cons??55,breath:o.breath??8});
  [['clarinet','Clarinet',8],['bassClarinet','Bass clarinet',9]].forEach(([id,name,wave])=>
    register(id,name,'WIND',()=>wind(wave,{pos:104,posZ:36})));
  // One air jet (AirJet.h) across six kinds of pipe.
  [['flute','Flute',28],['piccolo','Piccolo',20],['recorder','Recorder',0],['panpipes','Pan pipes',0],['shakuhachi','Shakuhachi',30],['ocarina','Ocarina',10]].forEach(([id,name,pulse],i)=>
    register(id,name,'flue',()=>wind(10+i,{pos:102,posY:64,posZ:pulse,cons:50,breath:30,env:{a:55,d:300,s:100,r:120}})));
  // BANK all the way up is the first bank of tongues alone; the second beats against it (an accordion's tremolo), and on a harmonica is the drawn note.
  [['accordion','Accordion',13,64],['harmonica','Harmonica',14,124],['reedOrgan','Reed organ',15,100],['melodica','Melodica',32,127]].forEach(([id,name,wave,bank])=>
    register(id,name,'freeReed',()=>physical(wave,110,64,bank,0,84,sustained)));
  // Registrations of one organ: STOPS on the pipes, DRAWBARS and ROTARY on the wheels.
  const pipes=(pos,posZ=0)=>({...physical(34,pos,64,posZ,50,90,{a:0,d:100,s:100,r:110}),snap:50,cons:50,breath:30});
  const wheels=(pos,posY,posZ,snap,breath)=>({...physical(33,pos,posY,posZ,50,90,{a:0,d:100,s:100,r:25}),snap,cons:0,breath});
  [['pipeFlute','Pipe organ · Flute',0,30],['pipeOrgan','Pipe organ · Principals',72,0],['pipeFull','Pipe organ · Full',127,0]].forEach(([id,name,pos,shake])=>
    register(id,name,'organ',()=>pipes(pos,shake)));
  [['wheelsBallad','Tonewheel organ · Ballad',0,0,44,20,100],['wheelsJazz','Tonewheel organ · Jazz',32,90,44,25,100],['wheelsShout','Tonewheel organ · Shout',110,0,127,62,60]].forEach(([id,name,...set])=>
    register(id,name,'organ',()=>wheels(...set)));
  ['Conga','Bongo','Tabla · Dayan','Tabla · Bayan','Djembe','Frame drum','Shaker','Tambourine'].forEach((name,i)=>
    register(hand[i],name,i<6?'head':'loose',
      ()=>physical(16+i,92,82,0,8,86,{a:0,d:1200,s:100,r:450})));
  register('churchBell','Church bell','bell',()=>({type:'PHYS',wave:3,pos:86,posY:43,damp:21,level:82,env:{a:1,d:3400,s:0,r:740}}));
  for(const spec of meta.physPresets){
    if(spec.kind!=='ACU')register(spec.id,spec.name,spec.kind,()=>native(spec));
    else register(spec.id,spec.name,fittedFamily(spec.wave),()=>fitted(spec.wave,spec));
  }
  for(const d of meta.acousticDrums)register(d.id,d.name,fittedFamily(d.prog),()=>fitted(d.prog,d));
  for(const [id,family] of Object.entries(assemblies))register(id,graphs[id].instrument,family,()=>assembly(id));
  for(const [i,name] of ['Bass','Tenor','Alto','Soprano'].entries()){
    register('singer'+i,name+' voice','VOICE',()=>({type:'VOICE',voiceType:i,choir:1,effort:60,breath:12,env:{a:32,d:450,s:90,r:180}}));
  }
  const graphOp=inst=>({type:'BUILT',inst,pos:64,posY:64,posZ:64,damp:50,snap:50,cons:50,breath:50,ratio:3,level:90});
  function assembly(id){
    const inst=structuredClone({...graphs[id],...window.S88Tuning?.[id]});
    return {...graphOp(inst),env:{a:4,d:1200,s:95,r:320}};
  }
  async function fitted(program,spec){
    const inst=await makeGraph(0,0,program,program);
    if(!inst)throw Error('Cannot build '+spec.name);
    if(program<=170)return {...graphOp(inst),pos:0,posY:spec.matter,posZ:spec.drive,damp:spec.uni,
      snap:spec.strike,cons:spec.bright,breath:spec.space,env:{a:1,d:program>=168?2800:1100,s:0,r:180}};
    return {...graphOp(inst),pos:0,posY:spec.pos,posZ:spec.posY,damp:spec.damp,
      snap:spec.snap,cons:spec.posZ,breath:spec.cons,env:spec.env};
  }
  async function preset(id){
    if(id==='piano_grand'||id==='piano_grand2')id='piano_grand3';
    const recipe=kits.find(k=>k.name===id);
    if(recipe){
      const kit=[];
      for(const p of recipe.pads){
        if(typeof p==='string'){
          const {patch}=await preset(p);
          patch.note=[53,64,60,40,48,49,60,60][hand.indexOf(p)];
          patch.ops[0].env={a:0,d:1250,s:0,r:180};
          kit.push(patch);
          continue;
        }
        const d=meta.acousticDrums.find(row=>row.prog===p);
        kit.push(window.S88.patch({name:d.name.replace(/ \(Modeled\)$/,'').replace(/^Jazz /,''),note:60,
          choke:p===167||p===168?1:0,algo:11,filter:0,ops:[await fitted(p,d)]}));
      }
      return {name:id,kit};
    }
    if(id==='stringMaterial'){
      const ids=['piano_grand3','gtr_nylon','cello','gtr_elec'];
      const ops=await Promise.all(ids.map(key=>models.find(m=>m.id===key).create()));
      const setup=makeCube(ops,[50,50,60],null,5);
      setup.materialMix=stringMix(setup.materialMix);
      setup.materialMix[9]=.75;
      setup.materialMix[12]=.25;
      const name='Material · Strings';
      return {name,patch:window.S88.patch({name,algo:11,filter:0,player:52,slop:0,...setup,ops})};
    }
    if(id==='material'){
      const ids=['piano_grand3','churchBell','cello','singer2'];
      const ops=await Promise.all(ids.map(key=>models.find(m=>m.id===key).create()));
      ops.forEach(op=>op.level=cornerLevel(op));
      const name='Material';
      return {name,patch:window.S88.patch({name,algo:11,filter:0,player:52,slop:0,...makeCube(ops),ops})};
    }
    if(id==='great'){
      const ops=ranks.map((key,i)=>({...assembly(key),ratio:[1,3,5,9][i],level:[65,90,54,32][i],pan:[-8,5,-14,16][i]}));
      return {name:'Great · Pipe organ',patch:window.S88.patch({name:'Great · Pipe organ',algo:11,filter:0,player:48,ops})};
    }
    const model=models.find(m=>m.id===id);
    const op=await model.create();
    const player=role(op)?58:0;
    return {name:model.name,patch:window.S88.patch({name:model.name,algo:11,filter:0,player,
      sympathy:op.type==='PIANO'?24:0,ops:[op]})};
  }
  return {models,preset};
}
// See material::Param in Material.h. The first three values are X, Y and body depth.
const material=[50,50,30, 55,68,35,50, 22,50,34,8, 50,50,50,65, 32,25,52,54, 0,0,0];
function describe(o){
  if(o.type==='TABLE'&&o.table==='BASICS')return 'classic';
  if(o.type==='WIND'&&o.wave>=4&&o.wave!==8&&o.wave!==9)return o.wave<8?'doubleReed':'flue';
  if(o.type==='PHYS'&&o.wave>=32)return o.wave===32?'freeReed':'organ';
  if(o.type==='PHYS'&&o.wave>=9&&o.wave<=23)
    return o.wave<=12?'bowed':o.wave<=15?'freeReed':o.wave<=21?'head':'loose';
  if(o.type==='PHYS'&&o.wave===3)return 'bell';
  const d=o.inst?.parts?.find(p=>p.kind==='ddsp')?.set;
  if(d?.coreA===0&&d.program>=128&&d.program<=146)
    return d.program<=131?'PIANO':d.program<=137?'GUITAR':d.program<=142?'BRASS':'WIND';
  if(d?.coreA===0&&d.program>=159&&d.program<=182)return fittedFamily(d.program);
  if(o.type==='STRUCK')return o.wave===4||o.wave>=16?'PIANO':o.wave<=5?'electric':[9,11,12,13].includes(o.wave)?'bell':'bar'; // (StruckKeys.h's order)
  if(o.type!=='BUILT')return families[o.type]?o.type:null;
  const driver=o.inst?.parts?.[0]?.kind;
  return {'jet.flute':'flue',reed:'WIND',mallet:'head'}[driver];
}
// Shared-body settings, in Material.h order after XYZ. These are voicing
// choices for the resonator, separate from each source's own DSP controls.
const bodies={
  PIANO:     [63,72,22,12, 68,63,26,12, 55,62,42,70, 50,22,76,55, 1,0,0],
  GUITAR:    [55,65,27,18, 55,47,35,16, 48,39,46,58, 47,26,44,52, 4,0,1],
  bowed:     [56,52,18,78, 48,54,21,28, 57,43,51,64, 48,31,58,62, 0,0,0],
  BRASS:     [74,44,61,72, 84,32,43,45, 67,28,69,89, 35,46,25,80, 2,4,2],
  WIND:      [64,58,39,65, 52,35,37,36, 55,26,44,80, 38,35,20,65, 2,4,2],
  doubleReed:[70,69,32,72, 65,36,42,51, 62,21,52,74, 45,42,23,67, 2,4,2],
  freeReed:  [61,49,51,81, 78,58,35,31, 39,51,36,62, 43,38,42,59, 3,2,1],
  flue:      [51,27,35,74, 35,23,32,25, 55,22,29,92, 25,42,24,66, 2,4,2],
  VOICE:     [49,32,46,75, 31,36,52,38, 35,47,56,77, 29,38,32,56, 3,0,2],
  bell:      [67,91,64,6, 91,88,10,16, 48,71,65,92, 36,43,61,77, 1,3,2],
  head:      [82,54,68,9, 46,45,59,31, 55,77,64,42, 54,19,48,72, 1,1,1],
  plate:     [65,84,74,7, 87,56,16,46, 41,91,77,95, 38,32,73,69, 1,3,2],
  bar:       [60,68,60,10, 78,68,33,16, 47,32,31,77, 45,26,33,62, 1,2,2],
  loose:     [45,79,55,22, 73,42,68,33, 21,44,75,81, 29,16,39,52, 3,3,1],
  electric:  [58,77,23,16, 81,72,29,34, 43,31,35,41, 32,31,21,48, 1,2,3],
  organ:     [47,33,43,83, 62,39,32,17, 66,54,45,82, 34,43,61,65, 2,4,2]
};
function cornerLevel(op){
  if(describe(op)==="bowed" && op.wave===11)return 94;
  return ({PIANO:100,bell:20,bowed:36,VOICE:32,BRASS:85,WIND:64,doubleReed:66})[describe(op)]??50;
}
function profile(op){
  if(describe(op)==='classic'){
    // Map the spectral character to shared body qualities for Morph and Fuse.
    const shape=Math.round((op.pos||0)*3/127);
    const edge=[4,29,94,77][shape];
    return [52,edge,50,98, 24+Math.round(edge*.65),48,12,Math.round(edge*.43),
      50,Math.round((op.posY??64)*100/127),edge,80, 35,12,4,55, 2,0,3];
  }
  const row=[...(bodies[describe(op)]||material.slice(3))];
  if(op.type==='GUITAR'){
    row[1]=Math.round((op.pos??64)*100/127);
    row[2]=Math.round((op.posY??64)*100/127);
    if([2,3,4].includes(op.wave)){
      row[18]=3;
      row[4]=78;
      row[11]=86;
    }
  }
  if(op.type==='PHYS'&&op.wave>=9&&op.wave<=12){
    row[2]=Math.round(op.posY*100/127);
    row[8]=[35,43,60,76][op.wave-9];
  }
  if(op.type==='BRASS'||op.type==='WIND'){
    row[0]=Math.round((op.pos??80)*100/127);
    row[6]=Math.round(op.damp??40);
    if(op.type==='BRASS')row[8]=[44,54,68,74,86][op.wave]??67;
  }
  return row;
}
function weights(x,y){
  x/=100;y/=100;
  return [(1-x)*(1-y),x*(1-y),(1-x)*y,x*y];
}
const operations=['Mix','Morph','Multiply','Subtract','Add','Fuse'];
function blend(rows,x,y,operation=1){
  const w=weights(x,y);
  const nearest=w.indexOf(Math.max(...w));
  return rows[nearest].map((choice,j)=>{
    if(j>=16)return choice;
    const a=rows[0][j];
    const donors=w[1]*rows[1][j]+w[2]*rows[2][j]+w[3]*rows[3][j];
    const v=operation===2?a*(w[0]+donors/100):operation===3?a-donors:
      operation===4?a+donors:w[0]*a+donors;
    return Math.max(0,Math.min(100,Math.round(v)));
  });
}
// Move the contributing corners toward the requested value in proportion
// to available headroom. An edit at an endpoint affects only that endpoint.
function setAt(rows,x,y,j,value){
  const w=weights(x,y);
  if(j>=16){rows[w.indexOf(Math.max(...w))][j]=value;return;}
  const now=w.reduce((sum,k,i)=>sum+k*rows[i][j],0);
  if(Math.round(now)===value)return;
  const limit=value>now?100:0;
  const amount=(value-now)/(limit-now);
  for(let i=0;i<4;i++)if(w[i]>0)rows[i][j]=Math.max(0,Math.min(100,rows[i][j]+(limit-rows[i][j])*amount));
}
// Contact laws, modal spectra and radiation operators. Interpolate weights,
// never menu indices. The engine can render these coefficients without ops.
function physics(rows,x,y){
  const mix=Array(16).fill(0);
  mix[15]=.25;
  weights(x,y).forEach((w,i)=>{
    const row=rows[i];
    for(const [k,offset,max] of [[16,0,3],[17,4,4],[18,9,3]]){
      const choice=Math.round(row[k]);
      mix[k===16 && choice===4?13:offset+Math.min(max,Math.max(0,choice))]+=w;
    }
  });
  return mix;
}
// Pin the contacts and readout while the cube continues shaping the body.
// The engine stores these in the same coefficient array as ordinary Fuse.
function stringMix(auto){
  const mix=Array(16).fill(0);
  mix[0]=auto[0]||0;
  mix[1]=auto[1]||0;
  mix[13]=auto[13]||0;
  if(!mix[0]&&!mix[1]&&!mix[13])mix[13]=1;
  mix[4]=1;
  mix[12]=auto[12]||0;
  mix[9]=1-mix[12];
  mix[14]=1;
  mix[15]=auto[15]??.25;
  return mix;
}
function point(rows,x,y,z,operation){
  return {material:[x,y,z,...blend(rows,x,y,operation)],materialMode:operation,materialMix:physics(rows,x,y)};
}
function makeCube(ops,values,saved,operation=values?0:1){
  const [x,y,z]=values||material;
  const valid=saved?.length===4&&saved.every(row=>Array.isArray(row)&&row.length===19&&row.every(v=>Number.isFinite(v)&&v>=0&&v<=100));
  const rows=valid?saved.map(row=>[...row]):ops.map(profile);
  // Keep the current sound of an older or fitted preset at its saved point.
  if(!valid&&values)values.slice(3).forEach((v,j)=>setAt(rows,x,y,j,v));
  return {...point(rows,x,y,z,operation),materialCorners:rows,materialOrigin:profile(ops[0]).slice(0,16)};
}
function replaceCorner(patch,i,op){
  const {materialCorners:rows}=makeCube(patch.ops,patch.material,patch.materialCorners);
  rows[i]=profile(op);
  return {...point(rows,...patch.material.slice(0,3),patch.materialMode??0),
    ...(patch.materialMode===5&&patch.materialMix?.[14]?{materialMix:[...patch.materialMix]}:{}),
    materialCorners:rows,materialOrigin:profile(i===0?op:patch.ops[0]).slice(0,16)};
}
window.S88ModelKit={role,material,graphs,families,build,native,kits,describe,related,operations,point,physics,stringMix,makeCube,replaceCorner,cornerLevel,blend,setAt};
})();
