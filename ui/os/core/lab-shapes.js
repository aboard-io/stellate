// Two independent figures over one scale. Their clocks meet every twelve eighths.
// Preview, the map and editable patterns read the same finite performance.
(function (/** @type {any} */ root) {
'use strict';
const Store=root.S88LabStore, K=root.S88SeqKit;
const MOTIONS=['Forward','Reverse','Mirror'];
const LEN=96, PULSES=LEN/2, ALL=127;
const figures=[
  {name:'Triangle', offset:0, degrees:[0,4,2]},
  {name:'Square', offset:3, degrees:[4,7,5,2]}
];
/** @param {any} raw */
function read(raw) {
  return {
    mask:K.whole(raw?.mask,0,ALL,ALL),
    motion:MOTIONS.includes(raw?.motion)?raw.motion:'Forward',
    variation:K.whole(raw?.variation,0,100,34),
    seed:K.whole(raw?.seed,0,999999,1)
  };
}
const controls={
  motion:{path:['motion'],name:'Motion',names:MOTIONS,def:MOTIONS[0]},
  variation:{path:['variation'],name:'Variation',lo:0,hi:100,int:true,def:34,show:(/** @type {number} */ x)=>x+'%'}
};
/** @param {number} shape @param {number} index */
function bit(shape,index){
  const fig=figures[shape];
  return fig && Number.isInteger(shape) && Number.isInteger(index) && index>=0 && index<fig.degrees.length
    ? 1<<(fig.offset+index) : 0;
}
/** @param {ReturnType<typeof read>} s @param {number} shape @param {number} at */
function corner(s,shape,at){
  const backwards=s.motion==='Reverse'||(s.motion==='Mirror' && shape===1);
  return K.mod(backwards?-at:at,figures[shape].degrees.length);
}
// Leave the opening and each meeting intact. A rest leaves every other decision in place.
/** @param {ReturnType<typeof read>} s @param {number} shape @param {number} i @param {number} [seed] */
function passing(s,shape,i,seed=s.seed){
  if(i<12 || i%12===0 || K.hash(seed,shape,i)>=s.variation/100) return 0;
  return K.hash(seed,shape,i,1)<0.5?-1:1;
}
Store.define({
  id:'shapes',title:'SHAPES',fresh:()=>read(null),read,keys:()=>Object.keys(controls),
  setting:(/** @type {any} */ _, /** @type {string} */ key)=>Object.hasOwn(controls,key)?controls[/** @type {keyof typeof controls} */(key)]:null,
  acts:{
    vertex(/** @type {ReturnType<typeof read>} */ s, /** @type {any} */ a){
      const flag=bit(a.shape,a.index);
      if(!flag) return 'Choose a triangle corner (0–2) or a square corner (0–3).';
      if(a.on==null) s.mask^=flag;
      else if(a.on) s.mask|=flag;
      else s.mask&=~flag;
    },
    vary(/** @type {ReturnType<typeof read>} */ s){
      if(!s.mask) return 'Turn on a corner to hear a new take.';
      if(!s.variation) return 'Raise variation to hear a new take.';
      // With very few corners or very low variation, another seed can give the same take.
      for(let by=1;by<=256;by++){
        const seed=(s.seed+by)%1000000;
        for(let shape=0;shape<figures.length;shape++) for(let i=13;i<PULSES;i++){
          if(!(s.mask&bit(shape,corner(s,shape,i)))) continue;
          if(passing(s,shape,i,seed)!==passing(s,shape,i)){ s.seed=seed; return; }
        }
      }
      return 'Raise variation to hear a new take.';
    }
  }
});
let track=-1, pulse=-1;
/** the track it began on, whatever its place is now (Doc.whos) @type {number|undefined} */ let who;
const place=()=>root.S88Doc.whos().findIndex((/** @type {{id:number}} */ w)=>w.id===who);
/** @param {any} song @param {any} [state] @param {number} [t] */
function snapshot(song=root.S88.song,state=song.labs?.shapes,t=track) {
  const s=read(state);
  if(t<0) t=Number(root.S88App.labTrack(null,root.S88C.ctx().t));
  const env=K.env(song,t), tr=song.tracks[t], oct=root.S88.octave(song,tr);
  const mono=env.mono || tr?.mode===2;
  // Find two registers on the track's actual key lattice, including tunings with
  // more or fewer than twelve keys per octave. Never round to a MIDI major scale.
  const per=oct?.per||12, tonic=oct?.key??env.tonic, scale=env.scale;
  const homes=[48,60].map(low=>{
    const target=oct?oct.near(low+song.key):low+env.tonic;
    const index=scale.findIndex((/** @type {number} */ n)=>n>=target && K.mod(n-tonic,per)===0);
    return index<0 ? Math.max(0,scale.findIndex((/** @type {number} */ n)=>n>=target)) : index;
  });
  const notes=/** @type {{s:number,n:number,v:number,l:number}[]} */([]);
  const shapes=figures.map(({name,degrees},shape)=>{
    const count=degrees.length;
    const key=(/** @type {number} */ d)=>scale[K.clamp(homes[shape]+d,0,scale.length-1)];
    const vertices=degrees.map((degree,index)=>{
      const angle=(index+(shape?0.5:0))*2*Math.PI/count;
      const radius=shape?Math.SQRT1_2:0.5;
      return {index,x:K.clamp(0.5+radius*Math.sin(angle),0,1),y:K.clamp(0.5-radius*Math.cos(angle),0,1),
        on:!!(s.mask&bit(shape,index)),n:key(degree)};
    });
    for(let i=0;i<PULSES;i++){
      const j=corner(s,shape,i);
      if(!vertices[j].on) continue;
      const move=passing(s,shape,i);
      const n=key(degrees[j]+move);
      const v=(shape?72:66)+(j===0?22:0)+(i%4===0?7:0)-(move?8:0);
      // A monophonic instrument answers on the intervening sixteenth.
      notes.push({s:2*i+(mono?shape:0),n,v,l:mono?0.88:j===0?1.9:shape?1.25:1.55});
    }
    return {name,index:shape,vertices,current:pulse<0?-1:corner(s,shape,pulse)};
  });
  return {...s,len:LEN,pulse,playing:pulse>=0,track:t,shapes,notes:K.finish(notes,{...env,mono},LEN)};
}

// A preview owns its timers and releases only the keys it struck.
let timer=/** @type {any} */(null), due=0, step=0;
const ringing=new Map();
/** @param {number} n */
function release(n){
  clearTimeout(ringing.get(n));
  ringing.delete(n);
  const t=place();
  if(t>=0) root.S88.noteOff(t,n);
}
function stop(){
  clearTimeout(timer);
  for(const n of ringing.keys()) release(n);
  pulse=-1; track=-1;
}
/** @param {()=>void} fn @param {number} delay */
function later(fn,delay){
  const id=/** @type {any} */(setTimeout(fn,delay));
  id.unref?.();
  return id;
}
function tick(){
  const M=root.S88, song=M.song;
  // (a track before it was deleted or moved: the one at its place is another instrument)
  if(place()!==track || root.S88App.labTrack(track)<0) return stop();
  pulse=step>>1;
  const ms=15000*(M._internal.DIV_STEPS[song.tracks[track].div??1]||1)/(song.bpm||120);
  for(const q of snapshot(song).notes) if(q.s===step){
    if(ringing.has(q.n)) release(q.n);
    M.noteOn(track,q.n,q.v);
    ringing.set(q.n,later(()=>release(q.n),q.l*ms));
  }
  step=(step+1)%LEN;
  const now=root.performance.now();
  due=Math.max(due+ms,now);
  timer=later(tick,due-now);
}
/** @param {number} t */
function play(t){
  stop();
  root.S88.start?.();
  track=t; who=root.S88Doc.whos()[t]?.id; step=0; due=root.performance.now();
  tick();
}
const on=(/** @type {number} */ shape, /** @type {number} */ index)=>!!(Store.state('shapes').mask&bit(shape,index));
root.S88Shapes={snapshot,play,stop,on,pulse:()=>pulse};
})(window);
